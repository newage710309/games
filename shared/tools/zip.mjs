import { crc32, deflateRawSync } from 'node:zlib';

/** [{ name, data }] から ZIP を作る。日付を固定するので、中身が同じなら同じ ZIP になる。 */
export function makeZip(files) {
  const DATE = (2026 - 1980) * 512 + 1 * 32 + 1;
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of files) {
    const nameBytes = Buffer.from(name, 'utf8');
    const body = deflateRawSync(data, { level: 9 });
    const meta = Buffer.alloc(26);
    meta.writeUInt16LE(20, 0);
    meta.writeUInt16LE(0x0800, 2); // ファイル名は UTF-8
    meta.writeUInt16LE(8, 4);
    meta.writeUInt16LE(DATE, 8);
    meta.writeUInt32LE(crc32(data), 10);
    meta.writeUInt32LE(body.length, 14);
    meta.writeUInt32LE(data.length, 18);
    meta.writeUInt16LE(nameBytes.length, 22);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    locals.push(Buffer.from('PK\x03\x04', 'latin1'), meta, nameBytes, body);
    centrals.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), meta, tail, nameBytes);
    offset += 4 + meta.length + nameBytes.length + body.length;
  }
  const central = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, central, end]);
}
