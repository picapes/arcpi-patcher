import { patchJar } from "./patcher.js";

const $ = id => document.getElementById(id);
const drop = $("drop");
const fileInput = $("file");
let patchConfig;
let selectedPatch;

function log(text) {
    $("log").textContent += "\n" + text;
    $("log").scrollTop = 1e9;
}

function status(text) {
    $("status").textContent = text;
}

function autoSelectPatch(filename) {
    if ($("disableAutoDetect").checked) return;
    const patch = Object.entries(patchConfig.patches).find(([, definition]) =>
        definition.detectPrefixes.some(prefix => filename.startsWith(prefix))
    )?.[0];
    if (!patch) return;

    selectedPatch = patch;
    document.querySelectorAll(".patch-card").forEach(card => {
        card.classList.remove("active");
        card.setAttribute("aria-pressed", "false");
    });
    const selectedCard = document.querySelector(`[data-patch="${patch}"]`);
    selectedCard.classList.add("active");
    selectedCard.setAttribute("aria-pressed", "true");
    log("Auto-Detected Patch Type: " + patchConfig.patches[patch].name);
}

function closeDownloadPopup() {
    $("downloadPopup").style.display = "none";
}

function showDownloadPopup(blob, filename) {
    const popup = $("downloadPopup");
    const button = $("manualDownloadBtn");
    popup.style.display = "flex";
    popup.onclick = closeDownloadPopup;
    $("popupClose").onclick = closeDownloadPopup;

    button.onclick = () => {
        const anchor = document.createElement("a");
        anchor.href = URL.createObjectURL(blob);
        anchor.download = filename;
        anchor.click();
        closeDownloadPopup();
    };
}

async function patch(file) {
    autoSelectPatch(file.name);
    $("log").textContent = "Starting...";
    log("Patch Type: " + patchConfig.patches[selectedPatch].name);
    status("Loading");

    const result = await patchJar(file, patchConfig.patches[selectedPatch], {
        onProgress: (current, total) => {
            $("files").textContent = current;
            const percent = Math.round(current / total * 100);
            $("bar").style.width = percent + "%";
            $("bar").setAttribute("aria-valuenow", percent);
        },
        onCounts: (byteCount, languageCount) => {
            $("bytes").textContent = byteCount;
            $("langs").textContent = languageCount;
        },
        onLog: log,
        onStatus: status
    });

    if (result.success) {
        /*
        const anchor = document.createElement("a");
        anchor.href = URL.createObjectURL(result.blob);
        anchor.download = result.filename;
        anchor.click();
        */

        if (document.visibilityState === "visible") {
            showDownloadPopup(result.blob, result.filename);
        }
    }
}

$("popupClose").onclick = closeDownloadPopup;
$("downloadPopup").querySelector(".download-box").onclick = event => event.stopPropagation();

function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isJsonValue(value) {
    if (value === null || typeof value === "string" || typeof value === "boolean") return true;
    if (typeof value === "number") return Number.isFinite(value);
    if (Array.isArray(value)) return value.every(isJsonValue);
    return isObject(value) && Object.values(value).every(isJsonValue);
}

function isAssetUrl(value) {
    if (typeof value !== "string" || !value) return false;
    try {
        const baseUrl = new URL(import.meta.url);
        const assetUrl = new URL(value, baseUrl);
        return assetUrl.protocol === "https:" || assetUrl.origin === baseUrl.origin;
    } catch {
        return false;
    }
}

function validatePatchConfig(config) {
    if (!isObject(config) || !isObject(config.patches) || !config.patches[config.defaultPatch]) {
        throw new Error("patches.yml must define a defaultPatch and a patches object containing it.");
    }

    for (const [id, definition] of Object.entries(config.patches)) {
        if (
            !id ||
            !isObject(definition) ||
            typeof definition.name !== "string" ||
            typeof definition.description !== "string" ||
            typeof definition.image !== "string" ||
            (definition.animatedCapesSupport !== undefined && typeof definition.animatedCapesSupport !== "boolean") ||
            typeof definition.downloadUrl !== "string" ||
            !definition.downloadUrl.startsWith("https://") ||
            !Array.isArray(definition.detectPrefixes) ||
            !definition.detectPrefixes.every(prefix => typeof prefix === "string") ||
            !isObject(definition.bytecode) ||
            !Object.entries(definition.bytecode).every(([original, replacement]) =>
                typeof replacement === "string" &&
                new TextEncoder().encode(original).length === new TextEncoder().encode(replacement).length
            ) ||
            (definition.assets !== undefined && (
                !isObject(definition.assets) ||
                !Object.entries(definition.assets).every(([path, url]) =>
                    path.length > 0 &&
                    isAssetUrl(url)
                )
            )) ||
            !isObject(definition.lang) ||
            !Object.values(definition.lang).every(value => typeof value === "string") ||
            (definition.json !== undefined && (
                !isObject(definition.json) ||
                !Object.entries(definition.json).every(([filename, fields]) =>
                    filename.endsWith(".json") &&
                    isObject(fields) &&
                    Object.values(fields).every(isJsonValue)
                )
            )) ||
            (definition.info !== undefined && (
                !isObject(definition.info) ||
                !Object.entries(definition.info).every(([filename, fields]) =>
                    filename.endsWith("mcmod.info") &&
                    isObject(fields) &&
                    (fields.modid === undefined || typeof fields.modid === "string") &&
                    Object.values(fields).every(isJsonValue)
                )
            ))
        ) {
            throw new Error(`Invalid patch definition: ${id || "(empty id)"}`);
        }
    }
}

function renderPatchCards() {
    const container = document.querySelector(".patch-select");
    for (const [id, definition] of Object.entries(patchConfig.patches)) {
        const card = document.createElement("div");
        card.className = "patch-card";
        card.dataset.patch = id;
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        card.setAttribute("aria-pressed", String(id === selectedPatch));
        if (id === selectedPatch) card.classList.add("active");

        const image = document.createElement("img");
        image.src = definition.image;
        image.alt = "";

        const info = document.createElement("div");
        info.className = "info";
        const title = document.createElement("div");
        title.className = "title";
        title.textContent = definition.name;
        const description = document.createElement("div");
        description.className = "desc";
        description.textContent = definition.description;
        if (definition.animatedCapesSupport) {
            const supportTag = document.createElement("span");
            supportTag.className = "support-tag";
            supportTag.textContent = "Animated Capes Supported";
            info.append(title, description, supportTag);
        } else {
            info.append(title, description);
        }
        const downloadLink = document.createElement("a");
        downloadLink.className = "download-link";
        downloadLink.href = definition.downloadUrl;
        downloadLink.target = "_blank";
        downloadLink.rel = "noopener noreferrer";
        downloadLink.textContent = "Download " + definition.name;
        downloadLink.onclick = event => event.stopPropagation();
        info.append(downloadLink);
        card.append(image, info);

        card.onclick = () => {
            document.querySelectorAll(".patch-card").forEach(item => {
                item.classList.remove("active");
                item.setAttribute("aria-pressed", "false");
            });
            card.classList.add("active");
            card.setAttribute("aria-pressed", "true");
            selectedPatch = id;
            log("Selected: " + definition.name);
        };
        card.onkeydown = event => {
            if (event.target !== card || (event.key !== "Enter" && event.key !== " ")) return;
            event.preventDefault();
            card.click();
        };
        container.appendChild(card);
    }
}

async function initialize() {
    try {
        const response = await fetch(new URL("./patches.yml", import.meta.url));
        if (!response.ok) throw new Error(`Request failed with status ${response.status}`);

        patchConfig = window.jsyaml.load(await response.text());
        validatePatchConfig(patchConfig);
        selectedPatch = patchConfig.defaultPatch;
        renderPatchCards();

        $("disableAutoDetect").checked = localStorage.disableAutoDetect === "1";
        $("disableAutoDetect").onchange = () => {
            localStorage.disableAutoDetect = $("disableAutoDetect").checked ? "1" : "0";
        };

        drop.onclick = () => fileInput.click();
        fileInput.onchange = event => event.target.files[0] && patch(event.target.files[0]);
        drop.ondragover = event => {
            event.preventDefault();
            drop.classList.add("drag");
        };
        drop.ondragleave = () => drop.classList.remove("drag");
        drop.ondrop = event => {
            event.preventDefault();
            drop.classList.remove("drag");
            if (event.dataTransfer.files[0]) patch(event.dataTransfer.files[0]);
        };
    } catch (error) {
        status("Error");
        log(`Unable to load patches.yml: ${error.message}`);
    }
}

initialize();
