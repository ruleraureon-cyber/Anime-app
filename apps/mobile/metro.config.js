// Metro config: allow importing the shared content database from ../../content
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const contentRoot = path.resolve(projectRoot, '../../content');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [...(config.watchFolders || []), contentRoot];
config.resolver.extraNodeModules = { ...(config.resolver.extraNodeModules || {}), '@content': contentRoot };
module.exports = config;
