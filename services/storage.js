// Single place for document storage. Controllers call uploadDocument() and get
// back { fileName, fileUrl, key }; which backend holds the bytes is chosen by
// STORAGE_DRIVER in .env:
//
//   azure (default) Azure Blob Storage, container "documents" (current production)
//                   needs AZURE_STORAGE_CONNECTION_STRING
//   local           files on this server's disk, served by server.js at /documents
//                   needs PUBLIC_FILES_BASE_URL (e.g. https://api.example.com)
//                   optional STORAGE_LOCAL_DIR (default <project>/storage)
//
// The URL returned is what gets saved in the database, so it must stay
// publicly reachable for as long as the record exists.
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DRIVER = (process.env.STORAGE_DRIVER || "azure").trim().toLowerCase();
const CONTAINER_NAME = "documents";
const LOCAL_ROOT = path.resolve(
    process.env.STORAGE_LOCAL_DIR || path.join(__dirname, "..", "storage")
);
const LOCAL_DIR = path.join(LOCAL_ROOT, CONTAINER_NAME);
const PUBLIC_BASE_URL = (process.env.PUBLIC_FILES_BASE_URL || "").trim().replace(/\/+$/, "");

if (!["azure", "local"].includes(DRIVER)) {
    throw new Error(`STORAGE_DRIVER must be "azure" or "local", got "${DRIVER}"`);
}
if (DRIVER === "local" && !PUBLIC_BASE_URL) {
    throw new Error("STORAGE_DRIVER=local needs PUBLIC_FILES_BASE_URL (e.g. https://api.example.com)");
}
if (DRIVER === "local") {
    // Warn at startup (not only on the first upload) when the folder is unusable,
    // e.g. a server path like /var/www/files copied into a laptop's .env.
    try {
        fs.mkdirSync(LOCAL_DIR, { recursive: true });
        fs.accessSync(LOCAL_DIR, fs.constants.W_OK);
    } catch (err) {
        console.error(`[storage] WARNING: uploads will fail, cannot write to ${LOCAL_DIR} (${err.code}). Check STORAGE_LOCAL_DIR in .env.`);
    }
}

// Unique key per upload so two files with the same name no longer overwrite
// each other. The original name stays readable at the end.
function makeKey(originalName) {
    const base = path.basename(String(originalName || "file"))
        .replace(/[\\/:*?"<>|#%\u0000-\u001f]/g, "_")
        .slice(-150);
    return `${Date.now()}-${crypto.randomBytes(6).toString("hex")}-${base}`;
}

// ---- azure driver ---------------------------------------------------------
let containerClient = null;
function getAzureContainer() {
    if (!containerClient) {
        // Required lazily so the package is only needed while this driver is used.
        const { BlobServiceClient } = require("@azure/storage-blob");
        const conn = process.env.AZURE_STORAGE_CONNECTION_STRING;
        if (!conn) throw new Error("AZURE_STORAGE_CONNECTION_STRING is not set");
        containerClient = BlobServiceClient.fromConnectionString(conn).getContainerClient(CONTAINER_NAME);
    }
    return containerClient;
}

async function saveToAzure(file, key) {
    const blockBlobClient = getAzureContainer().getBlockBlobClient(key);
    await blockBlobClient.uploadStream(fs.createReadStream(file.path), undefined, undefined, {
        blobHTTPHeaders: { blobContentType: file.mimetype || "application/octet-stream" },
    });
    return blockBlobClient.url;
}

// ---- local driver ---------------------------------------------------------
async function saveToLocal(file, key) {
    await fs.promises.mkdir(LOCAL_DIR, { recursive: true });
    const target = path.join(LOCAL_DIR, key);
    try {
        await fs.promises.copyFile(file.path, target, fs.constants.COPYFILE_EXCL);
    } catch (err) {
        if (err.code === "EEXIST") throw new Error("Storage key collision, please retry the upload");
        throw err;
    }
    return `${PUBLIC_BASE_URL}/${CONTAINER_NAME}/${encodeURIComponent(key)}`;
}

// ---- public API -----------------------------------------------------------

// Stores a multer disk file (file.path) and removes the temp file afterwards.
// fileName is the original name without its extension, as the controllers
// have always returned it.
async function uploadDocument(file) {
    if (!file) return { fileName: "", fileUrl: "", key: "" };

    const key = makeKey(file.originalname);
    const fileUrl = DRIVER === "local" ? await saveToLocal(file, key) : await saveToAzure(file, key);
    fs.promises.unlink(file.path).catch(() => {});

    return {
        fileName: String(file.originalname).split(".").slice(0, -1).join("."),
        fileUrl,
        key,
    };
}

// Express router for GET /documents/<key> when files live on this server.
function localFilesRouter() {
    const express = require("express");
    const forceDownload = /\.(html?|svg|xml|js|mjs|xhtml)$/i;
    const router = express.Router();
    router.use(express.static(LOCAL_DIR, {
        index: false,
        dotfiles: "deny",
        maxAge: "7d",
        setHeaders(res, filePath) {
            res.setHeader("X-Content-Type-Options", "nosniff");
            // Never render uploaded markup on the API's origin.
            if (forceDownload.test(filePath)) res.setHeader("Content-Disposition", "attachment");
        },
    }));
    router.use((req, res) => res.status(404).end());
    return router;
}

module.exports = {
    uploadDocument,
    localFilesRouter,
    DRIVER,
    LOCAL_DIR,
    CONTAINER_NAME,
};
