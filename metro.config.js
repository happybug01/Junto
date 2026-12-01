const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);

// Permet d'importer les modules natifs locaux (modules/*) comme des packages.
config.watchFolders = [path.resolve(__dirname, "modules")];
config.resolver.nodeModulesPaths = [
  path.resolve(__dirname, "node_modules"),
  path.resolve(__dirname, "modules"),
];

module.exports = config;
