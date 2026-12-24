import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const SOURCE = join(ROOT, 'src');
const OUTPUT = join(ROOT, 'dist');

// The first day that a zip file can name: 1 January 1980.
const NO_DATE = 0x21;

function readData() {
  const entries = JSON.parse(readFileSync(join(ROOT, '../data/lgtm.json'), 'utf8'));
  const lines = entries.map(({ id, meaning, category, rarity }) => JSON.stringify({ id, meaning, category, rarity }));

  return Buffer.from(`const ENTRIES = [\n  ${lines.join(',\n  ')},\n];\n`);
}

// The files as they are in the source, and the data as one more. Sorted, so that each computer
// builds the same package.
export function packageFiles() {
  const names = readdirSync(SOURCE, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      join(entry.parentPath, entry.name)
        .slice(SOURCE.length + 1)
        .replaceAll('\\', '/'),
    );

  const files = names.map((name) => [name, readFileSync(join(SOURCE, name))]);

  return [...files, ['data.js', readData()]].sort(([left], [right]) => (left < right ? -1 : 1));
}

// A zip file without compression: its bytes do not depend on the version of a library, and the
// package is small as it is.
export function zip(files) {
  const contents = [];
  const directory = [];
  let offset = 0;

  for (const [name, content] of files) {
    const path = Buffer.from(name);
    const common = Buffer.alloc(26);

    common.writeUInt16LE(10, 0);
    common.writeUInt16LE(NO_DATE, 8);
    common.writeUInt32LE(crc32(content), 10);
    common.writeUInt32LE(content.length, 14);
    common.writeUInt32LE(content.length, 18);
    common.writeUInt16LE(path.length, 22);

    const place = Buffer.alloc(14);
    place.writeUInt32LE(offset, 10);

    contents.push(Buffer.from('PK\x03\x04', 'latin1'), common, path, content);
    directory.push(Buffer.from('PK\x01\x02\x0a\x00', 'latin1'), common, place, path);
    offset += 4 + common.length + path.length + content.length;
  }

  const list = Buffer.concat(directory);
  const end = Buffer.alloc(22);

  end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(list.length, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...contents, list, end]);
}

function build() {
  const files = packageFiles();
  const { version } = JSON.parse(files.find(([name]) => name === 'manifest.json')[1]);
  const target = join(OUTPUT, `lgtm-extension-${version}.zip`);

  for (const [name, content] of files) {
    const path = join(OUTPUT, 'unpacked', name);

    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }

  writeFileSync(target, zip(files));
  console.log(`${target}: ${files.length} files`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build();
