import { isMongo } from "../../config/data-source.js";
import { fetchHome, fetchLayout, fetchNearby } from "../wordpress/home.js";
import { readHome, readLayout, readNearby } from "./home.js";

// Homepage data from MongoDB, or from WordPress with DATA_SOURCE=wordpress.

export const getLayout = () => (isMongo() ? readLayout() : fetchLayout());
export const getHome = () => (isMongo() ? readHome() : fetchHome());
export const getNearby = (slug) => (isMongo() ? readNearby(slug) : fetchNearby(slug));
