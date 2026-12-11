// Note: bytes HAVE to be the same length as the original.
const BYTE_REPLACEMENTS_OPTIFINE = {
    "http://s.optifine.net/capes/": "https://s.syanic.org/capes_/",
    "https://s.optifine.net/capes/": "https://s.syanic.org/capes__/",
    "optifine.net/capeChange": "s.syanic.org/capeChange",
};

const LANG_REPLACEMENTS_OPTIFINE = {
    "of.options.skinCustomisation.ofCape": "PiCapes...",
    "of.options.capeOF.title": "PiCapes Cape",
    "of.options.capeOF.openEditor": "Open PiCapes Catalog",
    "of.options.capeOF.reloadCape": "Reload Cape",
    "of.options.capeOF.copyEditorLink": "Copy Cape Link",
    "of.message.capeOF.openEditor": "The PiCapes catalog should open in your web browser.",
    "of.message.capeOF.openEditorError": "Failed to open the PiCapes catalog in your web browser.",
    "of.message.capeOF.reloadCape": "Your cape will refresh in 15 seconds."
};

const BYTE_REPLACEMENTS_CAPESMOD = {
    "http://s.optifine.net/capes/": "https://s.syanic.org/capes_/",
    "https://s.optifine.net/capes/": "https://s.syanic.org/capes__/",
    "optifine.net/capeChange": "s.syanic.org/capeChange",
    "OptiFine": "PiCapes ",
    "Cloaks+": "OF Cape",
    "161.35.130.99": "of.syanic.org",
};

const LANG_REPLACEMENTS_CAPESMOD = {
    "modmenu.descriptionTranslation.capes": "[Patched with PiCapes] A mod that lets you use capes from PiCapes, LabyMod, Cosmetica, Wynntils, Capes++, and the MinecraftCapes Mod.",
    "options.capes.optifineeditor": "Open PiCapes Catalog"
};

export const PATCHES = {
    optifine: {
        name: "OptiFine Mod",
        replacements: BYTE_REPLACEMENTS_OPTIFINE,
        lang: LANG_REPLACEMENTS_OPTIFINE
    },
    capesmod: {
        name: "Capes Mod",
        replacements: BYTE_REPLACEMENTS_CAPESMOD,
        lang: LANG_REPLACEMENTS_CAPESMOD
    }
};

export const SCAN_EXT = [".class", ".lang", ".json", ".properties", ".cfg", ".txt"];
