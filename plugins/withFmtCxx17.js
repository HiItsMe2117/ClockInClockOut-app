// Xcode 26's clang rejects the `fmt` pod that React Native 0.76 ships ("call to consteval function
// ... is not a constant expression"). Compiling just that pod as C++17 avoids the consteval path.
// Remove this plugin after upgrading to an Expo SDK / React Native version with a newer fmt.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARKER = '# withFmtCxx17';
const SNIPPET = `
    ${MARKER}
    installer.pods_project.targets.each do |t|
      next unless t.name == 'fmt'
      t.build_configurations.each { |c| c.build_settings['CLANG_CXX_LANGUAGE_STANDARD'] = 'c++17' }
    end
`;

module.exports = (config) =>
  withDangerousMod(config, [
    'ios',
    (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
      let podfile = fs.readFileSync(file, 'utf8');
      if (!podfile.includes(MARKER)) {
        // Must run AFTER react_native_post_install, which sets every pod to C++20.
        podfile = podfile.replace(/(react_native_post_install\([\s\S]*?\n\s*\)\n)/, `$1${SNIPPET}`);
        fs.writeFileSync(file, podfile);
      }
      return cfg;
    },
  ]);
