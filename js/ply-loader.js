/**
 * PLY File Parser
 * Parses both ASCII and binary PLY point cloud files
 */
class PLYLoader {
  static parse(buffer) {
    const text = new TextDecoder().decode(new Uint8Array(buffer, 0, Math.min(1024, buffer.byteLength)));
    if (!text.startsWith('ply')) throw new Error('Not a valid PLY file');

    const isBinary = text.includes('format binary_little_endian') || text.includes('format binary_big_endian');
    return isBinary ? PLYLoader.parseBinary(buffer) : PLYLoader.parseASCII(buffer);
  }

  static parseASCII(buffer) {
    const text = new TextDecoder().decode(buffer);
    const lines = text.split('\n');
    let headerEnd = 0;
    let numVertices = 0;
    const props = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.startsWith('element vertex')) numVertices = parseInt(line.split(' ')[2]);
      if (line.startsWith('property')) props.push(line.split(' ')[2]);
      if (line === 'end_header') { headerEnd = i + 1; break; }
    }
    const positions = new Float32Array(numVertices * 3);
    const colors = new Float32Array(numVertices * 3);
    const xi = props.indexOf('x'), yi = props.indexOf('y'), zi = props.indexOf('z');
    const ri = props.indexOf('red') !== -1 ? props.indexOf('red') : (props.indexOf('r') !== -1 ? props.indexOf('r') : props.indexOf('diffuse_red'));
    const gi = props.indexOf('green') !== -1 ? props.indexOf('green') : (props.indexOf('g') !== -1 ? props.indexOf('g') : props.indexOf('diffuse_green'));
    const bi = props.indexOf('blue') !== -1 ? props.indexOf('blue') : (props.indexOf('b') !== -1 ? props.indexOf('b') : props.indexOf('diffuse_blue'));
    let hasColor = ri !== -1 && gi !== -1 && bi !== -1;

    for (let i = 0; i < numVertices; i++) {
      const parts = lines[headerEnd + i].trim().split(/\s+/);
      positions[i * 3]     = parseFloat(parts[xi]);
      positions[i * 3 + 1] = parseFloat(parts[yi]);
      positions[i * 3 + 2] = parseFloat(parts[zi]);
      if (hasColor) {
        colors[i * 3]     = parseInt(parts[ri]) / 255;
        colors[i * 3 + 1] = parseInt(parts[gi]) / 255;
        colors[i * 3 + 2] = parseInt(parts[bi]) / 255;
      } else {
        colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = 0.7;
      }
    }

    return { positions, colors, numVertices, hasColor };
  }

  static parseBinary(buffer) {
    const text = new TextDecoder().decode(new Uint8Array(buffer, 0, 2048));
    const lines = text.split('\n');
    let headerByteLen = 0;
    let numVertices = 0;
    const props = [];
    const propTypes = [];
    const isBigEndian = text.includes('format binary_big_endian');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.startsWith('element vertex')) numVertices = parseInt(line.split(' ')[2]);
      if (line.startsWith('property')) {
        props.push(line.split(' ')[2]);
        propTypes.push(line.split(' ')[1]);
      }
      if (line === 'end_header') {
        headerByteLen = 0;
        for (let j = 0; j <= i; j++) headerByteLen += new TextEncoder().encode(lines[j] + '\n').length;
        break;
      }
    }

    const typeSize = { float: 4, double: 8, int: 4, uint: 4, short: 2, ushort: 2, uchar: 1, char: 1 };
    const stride = propTypes.reduce((s, t) => s + (typeSize[t] || 4), 0);

    const positions = new Float32Array(numVertices * 3);
    const colors = new Float32Array(numVertices * 3);
    const view = new DataView(buffer, headerByteLen);
    const xi = props.indexOf('x'), yi = props.indexOf('y'), zi = props.indexOf('z');
    const ri = props.indexOf('red') !== -1 ? props.indexOf('red') : (props.indexOf('r') !== -1 ? props.indexOf('r') : props.indexOf('diffuse_red'));
    const gi = props.indexOf('green') !== -1 ? props.indexOf('green') : (props.indexOf('g') !== -1 ? props.indexOf('g') : props.indexOf('diffuse_green'));
    const bi = props.indexOf('blue') !== -1 ? props.indexOf('blue') : (props.indexOf('b') !== -1 ? props.indexOf('b') : props.indexOf('diffuse_blue'));
    const hasColor = ri !== -1 && gi !== -1 && bi !== -1;

    // Compute byte offsets per property
    const offsets = [];
    let off = 0;
    for (let p = 0; p < props.length; p++) {
      offsets.push(off);
      off += typeSize[propTypes[p]] || 4;
    }

    const le = !isBigEndian;
    for (let i = 0; i < numVertices; i++) {
      const base = i * stride;
      positions[i * 3]     = view.getFloat32(base + offsets[xi], le);
      positions[i * 3 + 1] = view.getFloat32(base + offsets[yi], le);
      positions[i * 3 + 2] = view.getFloat32(base + offsets[zi], le);
      if (hasColor) {
        colors[i * 3]     = view.getUint8(base + offsets[ri]) / 255;
        colors[i * 3 + 1] = view.getUint8(base + offsets[gi]) / 255;
        colors[i * 3 + 2] = view.getUint8(base + offsets[bi]) / 255;
      } else {
        colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = 0.7;
      }
    }

    return { positions, colors, numVertices, hasColor };
  }
}
