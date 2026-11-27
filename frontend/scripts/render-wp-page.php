<?php
/**
 * Prints the HTML of a page of the LOCAL WordPress site (used to build stylesheets for rebuilt pages).
 *   php scripts/render-wp-page.php brands/phenix-salon-suites
 * Changes nothing in WordPress: the geo CSV that the brand template expects, and that is missing locally, is supplied
 * from the temp folder through a filter that exists only in this process.
 */
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
$path = trim($argv[1], '/');
$_SERVER['HTTP_HOST'] = $_SERVER['SERVER_NAME'] = 'localhost';
$_SERVER['REQUEST_URI'] = "/suitefinder/$path/"; $_SERVER['REQUEST_METHOD'] = 'GET'; $_SERVER['SERVER_PROTOCOL'] = 'HTTP/1.1';
$_SERVER['SCRIPT_NAME'] = $_SERVER['PHP_SELF'] = '/suitefinder/index.php';
$_SERVER['SCRIPT_FILENAME'] = 'C:/xampp/htdocs/suitefinder/index.php';
$_SERVER['HTTP_USER_AGENT'] = $argv[2] ?? 'Mozilla/5.0 (Windows NT 10.0) Chrome/130';
define('WP_USE_THEMES', true);
require rtrim(getenv('WP_PATH') ?: 'C:/xampp/htdocs/suitefinder', '/') . '/wp-load.php';

$stub = sys_get_temp_dir() . '/sf-geo';
if (!is_dir("$stub/geo_table")) mkdir("$stub/geo_table", 0777, true);
file_put_contents("$stub/geo_table/Geo_Table.csv", "00000,00000,-,-,-,-,Philadelphia,-,-\n");
add_filter('upload_dir', function ($dir) use ($stub) {
	foreach (debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS) as $frame) {
		if (isset($frame['file']) && basename($frame['file']) === 'single-brands.php') { $dir['basedir'] = $stub; break; }
	}
	return $dir;
});
wp();
require ABSPATH . WPINC . '/template-loader.php';
