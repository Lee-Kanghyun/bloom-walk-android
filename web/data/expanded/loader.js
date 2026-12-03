// Geofabrik Korea extract. Tiles contain complete features; their index extents
// overlap by design so a river or park is found from any part of its geometry.
const base = new URL('./', import.meta.url);
const scale = 100000;
const memory = new Map();
const inflight = new Map();
let indexRequest;

function intersects(a, b) {
  return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
}

function selectedKinds(keys, selected) {
  return !selected || keys.some(key => selected.has(key));
}

export function expandedIndex() {
  if (!indexRequest) {
    indexRequest = fetch(new URL('index.json', base)).then(async response => {
      if (!response.ok) throw Error('대한민국 후보지 목록을 읽을 수 없습니다.');
      const index = await response.json();
      if (index.version !== 1 || !Array.isArray(index.chunks)) throw Error('지원하지 않는 후보지 목록입니다.');
      return index;
    }).catch(error => {
      indexRequest = null;
      throw error;
    });
  }
  return indexRequest;
}

export async function readGzipJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error('후보지 구역을 읽을 수 없습니다.');
  let buffer = await response.arrayBuffer();
  const prefix = new Uint8Array(buffer, 0, 2);
  // Static hosts may serve the .gz file verbatim or with Content-Encoding.
  if (prefix[0] === 0x1f && prefix[1] === 0x8b) {
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
    buffer = await new Response(stream).arrayBuffer();
  }
  return JSON.parse(new TextDecoder().decode(buffer));
}

async function readTile(filename) {
  const [dictionary, rows] = await readGzipJSON(new URL('tiles/' + filename, base));
  return {dictionary, rows, features: new WeakMap()};
}

async function tile(filename) {
  if (memory.has(filename)) {
    const cached = memory.get(filename);
    memory.delete(filename);
    memory.set(filename, cached);
    return cached;
  }
  if (!inflight.has(filename)) {
    const request = readTile(filename).then(result => {
      memory.set(filename, result);
      if (memory.size > 32) memory.delete(memory.keys().next().value);
      return result;
    }).finally(() => inflight.delete(filename));
    inflight.set(filename, request);
  }
  return inflight.get(filename);
}

function decodeLine(text) {
  const points = [];
  let index = 0;
  let lat = 0;
  let lon = 0;
  function next() {
    let value = 0, shift = 0, digit;
    do {
      digit = text.charCodeAt(index++) - 63;
      value |= (digit & 31) << shift;
      shift += 5;
    } while (digit >= 32);
    return (value & 1) ? ~(value >>> 1) : value >>> 1;
  }
  while (index < text.length) {
    lat += next();
    lon += next();
    points.push({lat: lat / scale, lon: lon / scale});
  }
  return points;
}

function feature(row, tags) {
  const [type, id, , name, y, x, , shape] = row;
  const element = {id, type: ['node', 'way', 'relation'][type], tags: {...tags}};
  if (name) element.tags.name = name;
  const position = {lat: y / scale, lon: x / scale};
  element.snapshotApproximationMeters = type === 0 ? 1 : 5;
  if (type === 0) Object.assign(element, position);
  else {
    element.center = position;
    if (type === 1) element.geometry = decodeLine(shape);
    else element.members = shape.map(([ref, inner, line]) => ({
      type: 'way', ref, role: inner ? 'inner' : 'outer', geometry: decodeLine(line),
    }));
  }
  return element;
}

function addMatches(source, box, selected, output) {
  for (const row of source.rows) {
    const [tags, keys] = source.dictionary[row[2]];
    if (!selectedKinds(keys, selected)) continue;
    const y = row[4], x = row[5];
    if (!intersects(row[6] || [y, x, y, x], box)) continue;
    if (!source.features.has(row)) source.features.set(row, feature(row, tags));
    output.push(source.features.get(row));
  }
}

export async function loadExpanded(box, selected, signal) {
  if (selected && selected.size === 0) return [];
  const index = await expandedIndex();
  const chunks = index.chunks.filter(([, bounds, kinds]) => intersects(box, bounds) && selectedKinds(kinds, selected));
  const scaled = box.map(value => value * scale);
  const features = [];
  let next = 0;
  let failure;
  async function worker() {
    while (!signal?.aborted && next < chunks.length) {
      const [filename] = chunks[next++];
      try {
        const source = await tile(filename);
        if (!signal?.aborted) addMatches(source, scaled, selected, features);
      } catch (error) {
        failure = error;
      }
    }
  }
  await Promise.all(Array.from({length: Math.min(5, chunks.length)}, worker));
  if (failure) {
    const error = new Error('일부 후보지 구역을 불러오지 못했습니다.', {cause: failure});
    error.partial = features;
    throw error;
  }
  return features;
}
