const SCAN_EXT = [".class", ".lang", ".json", ".info", ".properties", ".cfg", ".txt"];

function shouldScan(name) {
    return SCAN_EXT.some(extension => name.endsWith(extension));
}

function replaceBytes(data, oldString, newString) {
    const oldBytes = new TextEncoder().encode(oldString);
    const newBytes = new TextEncoder().encode(newString);
    let count = 0;

    for (let i = 0; i <= data.length - oldBytes.length; i++) {
        let matches = true;
        for (let j = 0; j < oldBytes.length; j++) {
            if (data[i + j] !== oldBytes[j]) {
                matches = false;
                break;
            }
        }
        if (matches) {
            data.set(newBytes, i);
            count++;
            i += oldBytes.length - 1;
        }
    }
    return count;
}

export async function patchJar(file, patchDefinition, { onProgress, onCounts, onLog, onStatus }) {
    const {
        bytecode,
        lang: languageReplacements,
        json: jsonReplacements = {},
        info: infoReplacements = {},
        assets: assetReplacements = {}
    } = patchDefinition;
    let byteCount = 0;
    let languageCount = 0;
    let assetCount = 0;
    let alreadyPatched = 0;
    let optiHits = 0;

    const zip = await window.JSZip.loadAsync(file);
    const output = new window.JSZip();
    const entries = Object.values(zip.files);

    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        onProgress(i + 1, entries.length);

        if (entry.dir) continue;

        if (Object.prototype.hasOwnProperty.call(assetReplacements, entry.name)) {
            let data;
            try {
                const response = await fetch(assetReplacements[entry.name]);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                data = new Uint8Array(await response.arrayBuffer());
            } catch (error) {
                onLog(`Skipped asset ${entry.name}: ${error instanceof Error ? error.message : String(error)}`);
                output.file(entry.name, await entry.async("uint8array"), { binary: true });
                continue;
            }
            output.file(entry.name, data, { binary: true });
            assetCount++;
            onLog(`Replaced asset ${entry.name}`);
            continue;
        }

        if (!shouldScan(entry.name)) {
            output.file(entry.name, await entry.async("uint8array"), { binary: true });
            continue;
        }

        if (entry.name.endsWith(".lang")) {
            let text = await entry.async("string");
            for (const [key, value] of Object.entries(languageReplacements)) {
                const pattern = new RegExp("^" + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "=.*$", "gm");
                const updatedText = text.replace(pattern, key + "=" + value);
                if (updatedText !== text) languageCount++;
                text = updatedText;
            }
            output.file(entry.name, text);
            continue;
        }

        if (entry.name.endsWith(".json") || entry.name.endsWith("mcmod.info")) {
            try {
                const json = JSON.parse(await entry.async("string"));
                let changed = false;
                const isMcmodInfo = entry.name.endsWith("mcmod.info");
                const fileReplacements = {
                    ...languageReplacements,
                    ...((isMcmodInfo ? infoReplacements : jsonReplacements)[entry.name] || {})
                };
                const modid = isMcmodInfo ? fileReplacements.modid : undefined;
                if (isMcmodInfo) delete fileReplacements.modid;
                const targets = isMcmodInfo
                    ? (Array.isArray(json) ? json : [json]).filter(metadata =>
                        metadata && typeof metadata === "object" && (
                            modid === undefined
                                ? Object.keys(fileReplacements).some(key => Object.prototype.hasOwnProperty.call(metadata, key))
                                : metadata.modid === modid
                        )
                    )
                    : [json];

                for (const target of targets) {
                    for (const [key, value] of Object.entries(fileReplacements)) {
                        if (Object.prototype.hasOwnProperty.call(target, key)) {
                            target[key] = value;
                            languageCount++;
                            changed = true;
                        }
                    }
                }
                output.file(entry.name, changed ? JSON.stringify(json, null, 2) : JSON.stringify(json));
                continue;
            } catch {}
        }

        const data = new Uint8Array(await entry.async("arraybuffer"));

        for (const string of Object.keys(bytecode)) {
            const bytes = new TextEncoder().encode(string);
            if (data.some((_, index) => index <= data.length - bytes.length && bytes.every((value, offset) => data[index + offset] === value))) optiHits++;
        }

        for (const string of Object.values(bytecode)) {
            const bytes = new TextEncoder().encode(string);
            if (data.some((_, index) => index <= data.length - bytes.length && bytes.every((value, offset) => data[index + offset] === value))) alreadyPatched++;
        }

        for (const [original, replacement] of Object.entries(bytecode)) {
            const count = replaceBytes(data, original, replacement);
            if (count) onLog(`${original} -> ${replacement} (${count})`);
            byteCount += count;
        }

        output.file(entry.name, data, { binary: true });
    }

    onCounts(byteCount, languageCount);
    onLog("");
    onLog("Summary:");
    let summary;
    if (byteCount === 0 && languageCount === 0 && assetCount === 0 && alreadyPatched > 0) {
        summary = "This JAR already appears to contain the PiCapes patch.";
    } else if (byteCount === 0 && languageCount === 0 && assetCount === 0 && optiHits === 0) {
        summary = "No OptiFine cape functionality was detected in this JAR.";
    } else {
        summary = `Patched successfully. ${byteCount} byte replacements, ${languageCount} localization replacements, ${assetCount} assets replaced.`;
    }
    onLog(summary);

    onStatus("Building");
    const success = byteCount > 0 || languageCount > 0 || assetCount > 0;
    const blob = success ? await output.generateAsync({ type: "blob", compression: "DEFLATE" }) : null;
    return {
        blob,
        filename: file.name.replace(/\.jar$/i, "") + "_picapes.jar",
        byteCount,
        languageCount,
        assetCount,
        success
    };
}
