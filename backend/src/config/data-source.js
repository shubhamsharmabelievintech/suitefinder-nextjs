
/** Where the homepage and listing page read their data: "mongodb" or "wordpress" (set DATA_SOURCE in backend/.env). */
export const isMongo = () => process.env.DATA_SOURCE === "mongodb";

/** Who checks logins: "mongodb" or "wordpress" (set AUTH_SOURCE in backend/.env). */
export const isMongoAuth = () => process.env.AUTH_SOURCE === "mongodb";
