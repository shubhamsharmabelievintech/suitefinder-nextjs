<?php
/**
 * Reads the LOCAL WordPress database (SELECT only) and prints one JSON document per line.
 * Used by run.mjs. Credentials are read from wp-config.php at run time and never copied.
 *
 * Lines: {"c":"<collection>","d":{...}}  ... and finally {"end":{...expected counts, skipped items}}
 * Typed values: {"$date":"..."} and {"$dec":"..."} are converted by the importer.
 */
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
ini_set('memory_limit', '1024M');
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

$wpPath = rtrim(getenv('WP_PATH') ?: 'C:/xampp/htdocs/suitefinder', '/\\');
$config = file_get_contents("$wpPath/wp-config.php");
preg_match_all("/define\(\s*'DB_(\w+)'\s*,\s*'([^']*)'/", $config, $m);
$c = array_combine($m[1], $m[2]);
if (!in_array($c['HOST'], ['localhost', '127.0.0.1'], true)) { fwrite(STDERR, "Refusing: database host is not local.\n"); exit(1); }

$db = new mysqli();
$db->options(MYSQLI_OPT_INT_AND_FLOAT_NATIVE, 1);
$db->real_connect($c['HOST'], $c['USER'], $c['PASSWORD'], $c['NAME']);
$db->set_charset('utf8mb4');
// one consistent snapshot, and guarantee that nothing can be written
$db->query('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
$db->query('START TRANSACTION READ ONLY');

// ---- rules ----
const POST_COLLECTIONS = ['locations' => 'locations', 'brands' => 'brands', 'geo' => 'geoPages', 'subscription' => 'plans', 'post' => 'articles', 'page' => 'pages', 'attachment' => 'media', 'nav_menu_item' => 'menuItems'];
const USER_TAXONOMIES = ['primary_trade', 'movingdays', 'salonspace', 'rental_time', 'userSalonSpace', 'salon_features_users'];
const SECRET_META = '/^(user_pass|password|_password|session_tokens|_application_passwords|default_password_nag|wp_googlesitekit_.*)$/';
const SECRET_OPTION = '/(secret|api_key|password)/i';
const SKIP_TABLES = '/^wp_(wf|yoast|w3tc|wpr_|wpmailsmtp|smush|actionscheduler|wpfm|newsletter_|fep|strong|links$|comments$|commentmeta$|user_registration_sessions$|email_log$|404_to_301$)/';
const CORE_TABLES = ['wp_posts', 'wp_postmeta', 'wp_terms', 'wp_termmeta', 'wp_term_taxonomy', 'wp_term_relationships', 'wp_users', 'wp_usermeta', 'wp_options'];

$expected = []; $skipped = ['tables' => [], 'metaKeys' => [], 'options' => [], 'postTypes' => []];

function out(string $collection, array $doc) {
    global $expected;
    $json = json_encode(['c' => $collection, 'd' => $doc], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PARTIAL_OUTPUT_ON_ERROR);
    echo $json, "\n";
    $expected[$collection] = ($expected[$collection] ?? 0) + 1;
}
function rows(string $sql) { global $db; return $db->query($sql, MYSQLI_USE_RESULT); }
/** MySQL date strings -> typed date. Wall-clock values are kept as they are (labelled UTC). */
function dt($v) {
    if (!is_string($v) || $v === '' || strncmp($v, '0000', 4) === 0) return null;
    return ['$date' => str_replace(' ', 'T', $v) . (strlen($v) === 10 ? 'T00:00:00' : '') . 'Z'];
}
/** MongoDB-safe key. */
function key_name($k) {
    $k = str_replace(["\0", '.'], ['', '_'], (string) $k);
    if ($k === '') return '_empty';
    return $k[0] === '$' ? '_' . $k : $k;
}
function clean($v) {
    if (is_object($v)) $v = (array) $v;
    if (!is_array($v)) return $v;
    $o = [];
    $list = array_keys($v) === range(0, count($v) - 1);
    foreach ($v as $k => $x) $o[$list ? $k : key_name($k)] = clean($x);
    return $list || !$o ? $o : (object) $o;
}
/** PHP serialized strings -> real arrays. Classes are never instantiated. */
function value($v) {
    if (is_string($v) && preg_match('/^(a:\d+:\{|O:\d+:"|s:\d+:"|b:[01];|i:-?\d+;|d:[\d.E+-]+;|N;)/', $v)) {
        $u = @unserialize($v, ['allowed_classes' => false]);
        if ($u !== false || $v === 'b:0;') return clean($u);
    }
    return $v;
}
/** All meta of the given owners: [ownerId => [key => value | [values]]]. */
function meta(string $table, string $idColumn, array $ids): array {
    global $skipped;
    if (!$ids) return [];
    $all = [];
    $order = $table === 'wp_usermeta' ? 'umeta_id' : 'meta_id';
    $r = rows("SELECT $idColumn, meta_key, meta_value FROM $table WHERE $idColumn IN (" . implode(',', $ids) . ") ORDER BY $order");
    while ($x = $r->fetch_row()) {
        [$id, $k, $v] = $x;
        if ($k === null || $k === '_edit_lock' || $k === '_edit_last') continue;
        if (preg_match(SECRET_META, $k)) { $skipped['metaKeys']["$table.$k"] = true; continue; }
        if ($k[0] === '_' && is_string($v) && preg_match('/^field_[0-9a-z]+$/', $v)) continue; // ACF internal reference
        $all[$id][key_name($k)][] = value($v);
    }
    $r->free();
    foreach ($all as &$keys) foreach ($keys as &$values) if (count($values) === 1) $values = $values[0];
    unset($keys, $values);
    return $all;
}

// ---- terms ----
$termIds = array_column($db->query('SELECT term_id FROM wp_terms')->fetch_all(), 0);
$termMeta = [];
foreach (array_chunk($termIds, 2000) as $chunk) $termMeta += meta('wp_termmeta', 'term_id', $chunk);
$tax = []; // term_taxonomy_id => [taxonomy, short reference]
foreach ($db->query('SELECT tt.term_taxonomy_id, tt.term_id, tt.taxonomy, tt.description, tt.parent, tt.count, t.name, t.slug FROM wp_term_taxonomy tt JOIN wp_terms t USING (term_id)')->fetch_all(MYSQLI_ASSOC) as $t) {
    $tax[$t['term_taxonomy_id']] = [$t['taxonomy'], ['termId' => $t['term_id'], 'name' => $t['name'], 'slug' => $t['slug']]];
    out('terms', ['_id' => $t['term_taxonomy_id'], 'termId' => $t['term_id'], 'taxonomy' => $t['taxonomy'], 'name' => $t['name'], 'slug' => $t['slug'],
        'description' => $t['description'], 'parentTermId' => $t['parent'], 'count' => $t['count'], 'meta' => (object) ($termMeta[$t['term_id']] ?? [])]);
}
unset($termMeta);

// relationships: user taxonomies point to users, all others to posts
$postTerms = []; $userTerms = [];
$r = rows('SELECT object_id, term_taxonomy_id FROM wp_term_relationships ORDER BY term_order, term_taxonomy_id');
while ($x = $r->fetch_row()) {
    if (!isset($tax[$x[1]])) continue;
    [$taxonomy, $ref] = $tax[$x[1]];
    if (in_array($taxonomy, USER_TAXONOMIES, true)) $userTerms[$x[0]][$taxonomy][] = $ref;
    else $postTerms[$x[0]][$taxonomy][] = $ref;
}
$r->free();

// ---- posts ----
$where = "post_type <> 'revision' AND post_status <> 'auto-draft'";
$postIds = array_column($db->query("SELECT ID FROM wp_posts WHERE $where ORDER BY ID")->fetch_all(), 0);
foreach (array_chunk($postIds, 500) as $chunk) {
    $pm = meta('wp_postmeta', 'post_id', $chunk);
    $posts = $db->query('SELECT * FROM wp_posts WHERE ID IN (' . implode(',', $chunk) . ')')->fetch_all(MYSQLI_ASSOC);
    foreach ($posts as $p) {
        $collection = POST_COLLECTIONS[$p['post_type']] ?? 'otherContent';
        $out = ['_id' => $p['ID'], 'type' => $p['post_type'], 'status' => $p['post_status'], 'slug' => $p['post_name'], 'title' => $p['post_title'],
            'content' => $p['post_content'], 'excerpt' => $p['post_excerpt'], 'parentId' => $p['post_parent'], 'authorId' => $p['post_author'], 'menuOrder' => $p['menu_order'],
            'createdAt' => dt($p['post_date_gmt']) ?? dt($p['post_date']), 'updatedAt' => dt($p['post_modified_gmt']) ?? dt($p['post_modified']),
            'terms' => (object) ($postTerms[$p['ID']] ?? []), 'meta' => (object) ($pm[$p['ID']] ?? [])];
        if ($p['post_type'] === 'attachment') { $out['mimeType'] = $p['post_mime_type']; $out['url'] = $p['guid']; }
        out($collection, $out);
    }
}
foreach ($db->query("SELECT post_type, COUNT(*) n FROM wp_posts WHERE NOT ($where) GROUP BY post_type")->fetch_all(MYSQLI_ASSOC) as $x) $skipped['postTypes'][$x['post_type'] . ' (revision / auto-draft)'] = $x['n'];

// ---- users (password hash is kept apart from the profile) ----
$userIds = array_column($db->query('SELECT ID FROM wp_users ORDER BY ID')->fetch_all(), 0);
foreach (array_chunk($userIds, 500) as $chunk) {
    $um = meta('wp_usermeta', 'user_id', $chunk);
    foreach ($db->query('SELECT * FROM wp_users WHERE ID IN (' . implode(',', $chunk) . ')')->fetch_all(MYSQLI_ASSOC) as $u) {
        $mine = $um[$u['ID']] ?? [];
        $caps = (array) ($mine['wp_capabilities'] ?? []);
        unset($mine['wp_capabilities'], $mine['wp_user_level']);
        out('users', ['_id' => $u['ID'], 'email' => strtolower(trim($u['user_email'])), 'login' => $u['user_login'], 'slug' => $u['user_nicename'], 'displayName' => $u['display_name'],
            'website' => $u['user_url'], 'roles' => array_keys(array_filter($caps)), 'registeredAt' => dt($u['user_registered']),
            'terms' => (object) ($userTerms[$u['ID']] ?? []), 'meta' => (object) $mine]);
        out('userCredentials', ['_id' => $u['ID'], 'hash' => $u['user_pass']]);
    }
}

// ---- settings (ACF option pages and a few site options) ----
$wanted = "'blogname','blogdescription','home','siteurl','permalink_structure','page_on_front','show_on_front','timezone_string','gmt_offset','date_format','time_format','theme_mods_suitefinder'";
foreach ($db->query("SELECT option_name, option_value FROM wp_options WHERE option_name LIKE 'options\\_%' OR option_name IN ($wanted)")->fetch_all(MYSQLI_ASSOC) as $o) {
    if (preg_match(SECRET_OPTION, $o['option_name'])) { $skipped['options'][] = $o['option_name']; continue; }
    out('settings', ['_id' => $o['option_name'], 'value' => value($o['option_value'])]);
}

// ---- application tables (column names are kept) ----
foreach (array_column($db->query('SHOW TABLES')->fetch_all(), 0) as $table) {
    if (in_array($table, CORE_TABLES, true)) continue;
    if (preg_match(SKIP_TABLES, $table)) { $skipped['tables'][] = $table; continue; }
    $columns = $db->query("SHOW COLUMNS FROM `$table`")->fetch_all(MYSQLI_ASSOC);
    $primary = array_values(array_filter($columns, fn($x) => $x['Key'] === 'PRI'));
    $pk = count($primary) === 1 ? $primary[0]['Field'] : null;
    $dates = []; $decimals = [];
    foreach ($columns as $col) {
        if (preg_match('/^(datetime|timestamp|date\b)/', $col['Type'])) $dates[] = $col['Field'];
        if (strpos($col['Type'], 'decimal') === 0) $decimals[] = $col['Field'];
    }
    $collection = lcfirst(str_replace('_', '', ucwords(strtolower(preg_replace('/^wp_/', '', $table)), '_')));
    $expected[$collection] = $expected[$collection] ?? 0;
    $n = 0;
    $r = rows("SELECT * FROM `$table`" . ($pk ? " ORDER BY `$pk`" : ''));
    while ($row = $r->fetch_assoc()) {
        $out = ['_id' => $pk ? $row[$pk] : ++$n];
        foreach ($row as $k => $v) {
            if ($k === $pk) continue;
            if (in_array($k, $dates, true)) $v = dt($v);
            elseif ($v !== null && in_array($k, $decimals, true)) $v = ['$dec' => (string) $v];
            else $v = value($v);
            $out[key_name($k)] = $v;
        }
        out($collection, $out);
    }
    $r->free();
}

// ---- expected counts, taken directly from MySQL (independent of the loop above) ----
$count = fn($sql) => (int) $db->query($sql)->fetch_row()[0];
$check = ['users' => $count('SELECT COUNT(*) FROM wp_users'), 'terms' => $count('SELECT COUNT(*) FROM wp_term_taxonomy tt JOIN wp_terms t USING (term_id)')];
foreach (POST_COLLECTIONS as $type => $collection) $check[$collection] = $count("SELECT COUNT(*) FROM wp_posts WHERE post_type = '$type' AND $where");
$check['otherContent'] = $count("SELECT COUNT(*) FROM wp_posts WHERE post_type NOT IN ('" . implode("','", array_keys(POST_COLLECTIONS)) . "') AND $where");
foreach (array_column($db->query('SHOW TABLES')->fetch_all(), 0) as $table) {
    if (in_array($table, CORE_TABLES, true) || preg_match(SKIP_TABLES, $table)) continue;
    $check[lcfirst(str_replace('_', '', ucwords(strtolower(preg_replace('/^wp_/', '', $table)), '_')))] = $count("SELECT COUNT(*) FROM `$table`");
}
$db->query('COMMIT');

$skipped['metaKeys'] = array_keys($skipped['metaKeys']);
echo json_encode(['end' => ['expected' => $expected, 'mysql' => $check, 'skipped' => $skipped]]), "\n";
