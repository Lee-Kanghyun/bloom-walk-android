import {kinds} from './matching.js';
const lines = {
  map:'<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15"/>',
  book:'<path d="M4 4c3-1 5-.5 8 1 3-1.5 5-2 8-1v15c-3-1-5-.5-8 1-3-1.5-5-2-8-1zM12 5v15"/>',
  download:'<path d="M12 3v11m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  sliders:'<path d="M3 6h6m4 0h8M3 17h10m4 0h4"/><circle cx="11" cy="6" r="2"/><circle cx="15" cy="17" r="2"/>',
  reset:'<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
  refresh:'<path d="M4 10a8 8 0 0 1 13-6l3 3M20 3v5h-5M20 14a8 8 0 0 1-13 6l-3-3m0 4v-5h5"/>',
  pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/>',
  pins:'<path d="M17 9c0 4-5.5 9-5.5 9S6 13 6 9a5.5 5.5 0 1 1 11 0ZM7 17l-3 4h15l-3-4"/><circle cx="11.5" cy="9" r="1.5"/>',
  bell:'<path d="M5 16c2-2 2-3 2-7a5 5 0 0 1 10 0c0 4 0 5 2 7v1H5zM10 20c1 1 3 1 4 0"/>',
  locate:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
  leaf:'<path d="M12 21V9m0 7C5 16 3 12 3 8c6 0 9 2 9 8Zm0-4c0-7 3-9 9-9 0 6-3 9-9 9Z"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>',check:'<path d="m3 11 6 6 12-13"/>'
};
export function icon(name){return '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+lines[name]+'</svg>'}

const art = {
  mountain:'<path fill="#396047" d="M1 23v-3h2v-3h2v-3h2v-3h2V8h2V5h3v3h2v3h1v-1h2v3h2v3h2v3h2v4z"/><path fill="#75a063" d="M3 21v-2h2v-3h2v-3h2v-3h2v-2h2v4h2v3h2v3h2v3z"/><path fill="#c9dc9f" d="M7 14v-2h2V9h2V6h2v3h2v3h-2v-1h-2v2H9v1z"/><path fill="#98b77a" d="M15 15h2v-3h2v3h2v3h2v3h-4v-3h-2v-2h-2z"/><path fill="#4e7955" d="M2 22h22v2H2z"/>',
  theme:'<g fill="none" stroke="#a65342" stroke-width="1.5"><path d="m12 2 6 2 4 6v6l-5 5H8l-5-5v-6l3-5zM12 3v10m0 0 8-6m-8 6 9 2m-9-2L5 6m7 7-8 2"/><path d="m7 24 5-12 6 12"/></g><path fill="#be7246" d="M5 23h15v2H5z"/><g fill="#ca654e"><path d="M10 1h5v3h-5zM1 12h4v4H1zm19 0h4v4h-4zM5 18h4v4H5zm11 0h4v4h-4z"/></g><path fill="#edaa53" d="M3 5h4v4H3zm15 0h4v4h-4zm-8 5h5v4h-5z"/>',
  stadium:'<path fill="#68528e" d="M2 10h2V8h3V6h11v2h4v2h2v8h-2v3h-3v2H8v-2H5v-2H2z"/><path fill="#b79cd4" d="M3 11h3V9h3V7h8v2h4v2h2v3h-3v2h-3v1H9v-1H6v-2H3z"/><path fill="#555a77" d="M6 11h3V9h8v1h3v3h-2v2H9v-1H6z"/><path fill="#92b36f" d="M8 12h3v-2h5v1h2v2h-3v1H9v-1H8z"/><path fill="#d8c8eb" d="M3 14h2v3H3zm4 3h2v3H7zm5 1h2v3h-2zm5-1h2v3h-2zm4-3h2v3h-2z"/><path fill="#79628f" d="M5 8V4h1v4zm14 0V3h1v5z"/><path fill="#e4a461" d="M6 3h4v2H6zm14-1h4v2h-4z"/>'
};
export function sprite(kind){
  if(!art[kind])return '<span class="emoji-icon" aria-hidden="true">'+(kinds[kind]?.emoji||'🌱')+'</span>';
  return '<svg class="pixel" aria-hidden="true" viewBox="0 0 26 26" shape-rendering="crispEdges">'+art[kind]+'</svg>';
}

