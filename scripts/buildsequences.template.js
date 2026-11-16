module.exports = (build) => {
	return {
		linux: [
			{ command: "mkdir -v Build", name: "mkdir", failureAllowed: true },
			{ command: "mkdir -v .tsOut", name: "mkdir", failureAllowed: true },
			{ command: "yarn run tsc --pretty", name: "Compile TS" },
			{
				command:
					"yarn run rollup src/lib/sdk/declarations.ts --plugin dts --file src/assets/sdk/src/generated/declarations.d.ts",
				name: "SDK type declarations"
			},
			{ command: "yarn run backpack-cli --use-sea", name: "Generate ROM Config" },
			{
				command: "node scripts/buildinfo.js .tsOut/buildinfo.js",
				name: "Generate build info"
			},
			{
				command:
					"yarn run esbuild .tsOut/main.js --bundle --minify --outfile=./.tsOut/bundle.js --platform=node",
				name: "Bundle"
			},
			{
				command: "node --experimental-sea-config sea-config.json",
				name: "Generate SEA executable"
			},
			{
				command: `cp "${build.NODE_EXECUTABLE_PATH}" "Build/${build.OUTPUT_EXECUTABLE_NAME}"`,
				name: "cp"
			},
			{
				command: `strip "Build/${build.OUTPUT_EXECUTABLE_NAME}"`,
				name: "Strip node binary"
			},
			{
				command: `yarn run postject Build/${build.OUTPUT_EXECUTABLE_NAME} NODE_SEA_BLOB Build/executable.blob --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2`,
				name: "Inject SEA executable"
			},
			{
				command: `cp "Build/${build.OUTPUT_EXECUTABLE_NAME}" "Build/${build.PACKAGE_NAME}"`,
				name: "cp"
			}
		],
		"linux-dev": [
			{ command: "mkdir -v .tsOut", name: "mkdir", failureAllowed: true },
			{
				command: "yarn run backpack-cli --use-sea --passthrough",
				name: "backpack-cli --use-sea --passthrough"
			}
		],
		darwin: [
			{ command: "mkdir -v Build", name: "mkdir", failureAllowed: true },
			{ command: "mkdir -v .tsOut", name: "mkdir", failureAllowed: true },
			{ command: "yarn run tsc --pretty", name: "tsc --pretty" },
			{
				command:
					"yarn run rollup src/lib/sdk/declarations.ts --plugin dts --file src/assets/sdk/src/generated/declarations.d.ts",
				name: "SDK type declarations"
			},
			{ command: "yarn run backpack-cli --use-sea", name: "backpack-cli --use-sea" },
			{ command: "node scripts/buildinfo.js .tsOut/buildinfo.js", name: "scripts/buildinfo" },
			{
				command:
					"yarn run esbuild .tsOut/main.js --bundle --minify --outfile=./.tsOut/bundle.js --platform=node",
				name: "esbuild"
			},
			{
				command: "node --experimental-sea-config sea-config.json",
				name: "node --experimental-sea-config sea-config.json"
			},
			{
				command: `cp "${build.NODE_EXECUTABLE_PATH}" "Build/${build.OUTPUT_EXECUTABLE_NAME}"`,
				name: "cp"
			},
			{
				command: `yarn run postject Build/${build.OUTPUT_EXECUTABLE_NAME} NODE_SEA_BLOB Build/executable.blob --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2 --macho-segment-name NODE_SEA `,
				name: "postject"
			},
			{
				command: `cp "Build/${build.OUTPUT_EXECUTABLE_NAME}" "Build/${build.PACKAGE_NAME}"`,
				name: "cp final"
			}
		],
		"darwin-dev": [
			{ command: "mkdir -v .tsOut", name: "mkdir", failureAllowed: true },
			{
				command: "yarn run backpack-cli --use-sea --passthrough",
				name: "backpack-cli --use-sea --passthrough"
			}
		],
		win: [
			{ command: "mkdir -v Build", name: "mkdir", failureAllowed: true },
			{ command: "mkdir -v .tsOut", name: "mkdir", failureAllowed: true },
			{ command: "yarn run tsc --pretty", name: "tsc --pretty" },
			{
				command:
					"yarn run rollup src/lib/sdk/declarations.ts --plugin dts --file src/assets/sdk/src/generated/declarations.d.ts",
				name: "SDK type declarations"
			},
			{ command: "yarn run backpack-cli --use-sea", name: "backpack-cli --use-sea" },
			{ command: "node scripts/buildinfo.js .tsOut/buildinfo.js", name: "scripts/buildinfo" },
			{
				command:
					"yarn run esbuild .tsOut/main.js --bundle --minify --outfile=./.tsOut/bundle.js --platform=node",
				name: "esbuild"
			},
			{
				command: "node --experimental-sea-config sea-config.json",
				name: "node --experimental-sea-config sea-config.json"
			},
			{
				command: `cp "${build.NODE_EXECUTABLE_PATH}" "Build/${build.OUTPUT_EXECUTABLE_NAME}"`,
				name: "cp"
			},
			{
				command: `yarn run postject Build/${build.OUTPUT_EXECUTABLE_NAME} NODE_SEA_BLOB Build/executable.blob --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2`,
				name: "postject"
			},
			{
				command: `cp "Build/${build.OUTPUT_EXECUTABLE_NAME}" "Build/${build.PACKAGE_NAME}.exe"`,
				name: "cp final"
			}
		],
		jsonly: [
			{ command: "mkdir -v Build", name: "mkdir", failureAllowed: true },
			{ command: "mkdir -v .tsOut", name: "mkdir", failureAllowed: true },
			{ command: "yarn run tsc --pretty", name: "tsc --pretty" },
			{
				command:
					"yarn run rollup src/lib/sdk/declarations.ts --plugin dts --file src/assets/sdk/src/generated/declarations.d.ts",
				name: "SDK type declarations"
			},
			{
				command: "yarn run backpack-cli --use-sea --passthrough",
				name: "backpack-cli --use-sea --passthrough"
			},
			{ command: "node scripts/buildinfo.js .tsOut/buildinfo.js", name: "scripts/buildinfo" },
			{
				command:
					"yarn run esbuild .tsOut/main.js --bundle --minify --outfile=./.tsOut/bundle.js --platform=node",
				name: "esbuild"
			},
			{ command: "cp -v .tsOut/bundle.js ./Build", name: "copy bundle" },
			{ command: "mkdir -vp Build/src", name: "make assets directory", failureAllowed: true },
			{ command: "cp -rv src/assets Build/src", name: "copy assets" },
			{ command: "cp -rv .tsOut Build/.tsOut", name: "copy code" }
		]
	};
};
