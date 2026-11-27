import { crc32, deflateRaw } from 'node:zlib'
import { open, readFile, readdir, rename, rm } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { promisify } from 'node:util'

const deflate = promisify(deflateRaw)

/** Every file under `root` (relative paths), skipping top-level folders named in `skip`. */
export async function walk(root: string, skip: string[] = [], dir = root): Promise<string[]> {
  const out: string[] = []
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, e.name)
    if (dir === root && skip.includes(e.name)) continue
    if (e.isDirectory()) out.push(...(await walk(root, skip, full)))
    else if (e.isFile()) out.push(relative(root, full))
  }
  return out
}

/** Writes `files` (relative to `root`) into a zip at `target`, one file in memory at a time; atomic. */
export async function zipFiles(root: string, files: string[], target: string): Promise<void> {
  const tmp = `${target}.part`
  const out = await open(tmp, 'w')
  const central: Buffer[] = []
  let offset = 0
  const put = async (b: Buffer) => {
    await out.write(b)
    offset += b.length
  }
  try {
    for (const file of files) {
      const data = await readFile(join(root, file))
      const packed = await deflate(data)
      const name = Buffer.from(file.split(sep).join('/'))
      const common = Buffer.alloc(26)
      common.writeUInt16LE(20, 0) // version needed
      common.writeUInt16LE(0x0800, 2) // UTF-8 names
      common.writeUInt16LE(8, 4) // deflate
      common.writeUInt16LE(0x21, 8) // date 1980-01-01
      common.writeUInt32LE(crc32(data), 10)
      common.writeUInt32LE(packed.length, 14)
      common.writeUInt32LE(data.length, 18)
      common.writeUInt16LE(name.length, 22)
      const entry = Buffer.alloc(46)
      entry.writeUInt32LE(0x02014b50, 0)
      entry.writeUInt16LE(20, 4) // version made by
      common.copy(entry, 6)
      entry.writeUInt32LE(offset, 42)
      central.push(entry, name)
      await put(Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), common, name, packed]))
    }
    const dir = Buffer.concat(central)
    const end = Buffer.alloc(22)
    end.writeUInt32LE(0x06054b50, 0)
    end.writeUInt16LE(files.length, 8)
    end.writeUInt16LE(files.length, 10)
    end.writeUInt32LE(dir.length, 12)
    end.writeUInt32LE(offset, 16)
    await put(Buffer.concat([dir, end]))
    await out.close()
    await rename(tmp, target)
  } catch (e) {
    await out.close().catch(() => undefined)
    await rm(tmp, { force: true })
    throw e
  }
}
