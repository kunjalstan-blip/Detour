// Every photo in the app, and who took it.
const files = import.meta.glob<string>('../photos/*.webp', { eager: true, import: 'default', query: '?url' });
let own: Record<string, string> = {};
/** Pictures that travel inside your trip file, never in the public app. */
export const ownPics = (p?: Record<string, string>) => { own = p ?? {}; };
export const pic = (k: string) => files[`../photos/${k}.webp`] ?? own[k] ?? '';
export const CREDITS: [keys: string, title: string, by: string, licence: string][] = [
  ['gulls', 'Black-headed gulls, Kunming', 'Charrine Liu', 'CC BY-SA 3.0'], ['dam', 'Black-headed gulls on Lake Dian', 'Zhangmoon618', 'CC BY-SA 3.0'], ['greenlake', 'Green Lake Park, Kunming', 'xiquinhosilva', 'CC BY 2.0'], ['stone', 'Stone Forest, Shilin', 'Ngguls', 'CC BY-SA 4.0'],
  ['pagodas', 'Three Pagodas from the Juying Pool', 'Ngguls', 'CC BY-SA 4.0'], ['cangshan', 'Qingbi Stream, Cangshan', 'JLDragon', 'Public domain'], ['lake', 'Erhai and Cangshan', 'Kcx36', 'CC BY-SA 4.0'], ['erhai-tree', 'Tree in front of Erhai', 'Mx. Granger', 'CC0'], ['xizhou', 'Xizhou old town', 'Mx. Granger', 'CC0'], ['baba', 'Xizhou baba', 'Mx. Granger', 'CC0'], ['shuanglang', 'Shuanglang from above', 'Zhouqiyang', 'CC0'], ['canola', 'Rapeseed fields, Dali', 'Yangpeifu', 'CC0'],
  ['market, pagoda-night', 'Gaozhuang at night', 'Roller Coaster Philosophy', 'CC BY 4.0'], ['temple', 'General Buddhist Temple, Jinghong', 'Yumeto', 'CC BY-SA 4.0'], ['forest', 'Rainforest, Xishuangbanna Tropical Botanical Garden', 'Yumeto', 'CC BY-SA 4.0'], ['dai-temple', 'Manting temple, Dai Park', 'Harald Groven', 'CC BY-SA 4.0'], ['tea', 'Tea hills around Yixiang, Pu’er', 'CatOnMars', 'CC BY 4.0'], ['mekong', 'Bridge lights on the Mekong, Jinghong', 'Mills Baker', 'CC BY 2.0'],
  ['anshun', 'Anshun Bridge, Chengdu', 'Daniel Lu', 'CC BY-SA 4.0'], ['hotpot', 'Split hotpot, Chengdu', 'Jpatokal', 'CC BY-SA 4.0'], ['panda', 'Panda climbing Chengdu IFS', 'Deepak-nsk', 'CC0'],
  ['private', 'Hotel rooms, and any place not listed here', 'your trip file', 'kept on this phone, not part of the public app'],
];
