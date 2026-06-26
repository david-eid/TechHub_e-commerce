import axios from "axios";

const OSIMART_BASE_URL = "https://api.osimart.com";
const OSIMART_STORE_ID = import.meta.env.VITE_OSIMART_STORE_ID || "b84d1118-898c-40df-8d14-eda52cbe0740";
const OSIMART_TOKEN = import.meta.env.VITE_OSIMART_TOKEN || "";
const OSIMART_API_ROOT = import.meta.env.VITE_OSIMART_API_ROOT || "/store/apis/";
const OSIMART_BANNERS_URL = import.meta.env.VITE_OSIMART_BANNERS_URL || "/store/apis/banners/";

const osimart = axios.create({
    baseURL: OSIMART_BASE_URL,
    headers: {
        "Content-Type": "application/json",
        StoreID: OSIMART_STORE_ID,
    },
});

osimart.interceptors.request.use((config) => {
    const token = OSIMART_TOKEN || localStorage.getItem("osimart_access") || localStorage.getItem("access");

    if (token) {
        config.headers.Authorization = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
    }

    return config;
});

const isAbsoluteUrl = (value) => /^https?:\/\//i.test(value);

const normalizeUrl = (value) => {
    if (!value || typeof value !== "string") return "";
    if (isAbsoluteUrl(value)) return value;
    if (value.startsWith("//")) return `https:${value}`;
    return `${OSIMART_BASE_URL}${value.startsWith("/") ? "" : "/"}${value}`;
};

const firstDefined = (...values) => values.find((value) => value !== undefined && value !== null && value !== "");

export const mediaAPI = {
    getImageUrl(value) {
        if (!value) return "";

        if (Array.isArray(value)) {
            const first = value.map((item) => mediaAPI.getImageUrl(item)).find(Boolean);
            return first || "";
        }

        if (typeof value === "string") {
            return normalizeUrl(value);
        }

        if (typeof value === "object") {
            return mediaAPI.getImageUrl(firstDefined(
                value.url,
                value.image_url,
                value.image,
                value.main_image,
                value.thumbnail,
                value.path,
                value.file,
                value.src
            ));
        }

        return "";
    },
};

const extractList = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.results)) return payload.results;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.objects)) return payload.objects;
    return [];
};

let apiRootCache = null;

const getApiRoot = async () => {
    if (!apiRootCache) {
        const response = await osimart.get(OSIMART_API_ROOT);
        apiRootCache = response.data || {};
    }

    return apiRootCache;
};

const findResourceUrl = async (resourceNames) => {
    const root = await getApiRoot();
    const entries = Object.entries(root || {});

    for (const name of resourceNames) {
        const match = entries.find(([key]) => key.toLowerCase().includes(name));
        if (match && typeof match[1] === "string") return match[1];
    }

    return "";
};

const fetchResourceList = async (resourceNames, params = {}) => {
    const resourceUrl = await findResourceUrl(resourceNames);

    if (!resourceUrl) {
        return [];
    }

    const response = await osimart.get(resourceUrl, { params });
    return extractList(response.data);
};

const fetchResourceDetail = async (resourceNames, id) => {
    const resourceUrl = await findResourceUrl(resourceNames);

    if (!resourceUrl || !id) {
        return null;
    }

    const separator = resourceUrl.endsWith("/") ? "" : "/";
    const response = await osimart.get(`${resourceUrl}${separator}${encodeURIComponent(id)}/`);
    return response.data || null;
};

export const productAPI = {
    list(params) {
        return fetchResourceList(["product", "item", "catalog"], params);
    },
    detail(id) {
        return fetchResourceDetail(["product", "item", "catalog"], id);
    },
};

export const categoryAPI = {
    list(params) {
        return fetchResourceList(["categor", "collection"], params);
    },
};

export const bannerAPI = {
    list(params) {
        return osimart.get(OSIMART_BANNERS_URL, {
            params: {
                ...params,
                _ts: Date.now(),
            },
            headers: {
                "Cache-Control": "no-cache",
                Pragma: "no-cache",
            },
        }).then((response) => extractList(response.data));
    },
};

export const getOsimartStoreId = () => OSIMART_STORE_ID;

export default osimart;
