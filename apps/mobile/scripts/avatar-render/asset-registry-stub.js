// react-native-svg's web build requires this only to resolve <Image> assets inside an SVG.
// The avatar has none, and the package isn't installed (native builds bring their own).
module.exports = { getAssetByID: () => null };
