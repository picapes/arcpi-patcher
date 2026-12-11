import { PATCHES } from "./patch-config.js";
import { patchJar } from "./patcher.js";

const $ = id => document.getElementById(id);
const drop = $("drop");
const fileInput = $("file");
let selectedPatch = "capesmod";

function log(text) {
    $("log").textContent += "\n" + text;
    $("log").scrollTop = 1e9;
}

function status(text) {
    $("status").textContent = text;
}

function autoSelectPatch(filename) {
    if ($("disableAutoDetect").checked) return;
    let patch = null;
    if (filename.startsWith("capes-")) patch = "capesmod";
    else if (filename.startsWith("OptiFine_")) patch = "optifine";
    if (!patch) return;

    selectedPatch = patch;
    document.querySelectorAll(".patch-card").forEach(card => card.classList.remove("active"));
    document.querySelector(`[data-patch="${patch}"]`).classList.add("active");
    log("Auto-Detected Patch Type: " + PATCHES[patch].name);
}

document.querySelectorAll(".patch-card").forEach(card => {
    card.onclick = () => {
        document.querySelectorAll(".patch-card").forEach(item => item.classList.remove("active"));
        card.classList.add("active");
        selectedPatch = card.dataset.patch;
        log("Selected: " + PATCHES[selectedPatch].name);
    };
});

$("disableAutoDetect").checked = localStorage.disableAutoDetect === "1";
$("disableAutoDetect").onchange = () => {
    localStorage.disableAutoDetect = $("disableAutoDetect").checked ? "1" : "0";
};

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
    log("Patch Type: " + PATCHES[selectedPatch].name);
    status("Loading");

    const result = await patchJar(file, selectedPatch, {
        onProgress: (current, total) => {
            $("files").textContent = current;
            $("bar").style.width = Math.round(current / total * 100) + "%";
        },
        onCounts: (byteCount, languageCount) => {
            $("bytes").textContent = byteCount;
            $("langs").textContent = languageCount;
        },
        onLog: log,
        onStatus: status
    });

    if (result.success) {
        const anchor = document.createElement("a");
        anchor.href = URL.createObjectURL(result.blob);
        anchor.download = result.filename;
        anchor.click();

        if (document.visibilityState === "visible") {
            showDownloadPopup(result.blob, result.filename);
        }
    }
}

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

$("popupClose").onclick = closeDownloadPopup;
$("downloadPopup").querySelector(".download-box").onclick = event => event.stopPropagation();
