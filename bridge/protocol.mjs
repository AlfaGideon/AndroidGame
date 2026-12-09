export const VERSION = 1;
export function validateCommand(c) {
  if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !/^[\w-]{1,80}$/.test(c.id)) throw Error('Invalid command id');
  switch (c.type) {
    case 'loadModel': {
      const u = new URL(c.url);
      if (u.protocol !== 'https:' || u.username || u.password || c.url.length > 2048) throw Error('HTTPS model URL required');
      break;
    }
    case 'camera': if (!['front','side','back','iso','top'].includes(c.preset)) throw Error('Invalid camera'); break;
    case 'wireframe': case 'skeleton': if (typeof c.enabled !== 'boolean') throw Error('Boolean required'); break;
    case 'animation': if (!Number.isInteger(c.index) || c.index < -1 || c.index > 500) throw Error('Invalid animation'); break;
    case 'status': case 'reset': break;
    default: throw Error('Unsupported command');
  }
  return c;
}
