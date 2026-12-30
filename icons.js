// Общие значки сайта
const paths = {
  heart: '<path d="M12 20s-8-4.8-8-11a4.6 4.600 0 0 1 8-3 4.6 4.600 0 0 1 8 3c0 6.2-8 11-8 11z"/>',
  comment: '<path d="M12 3.500a8.500 8.500 0 1 0 4 16l4.500 1-1-4.500A8.500 8.500 0 0 0 12 3.500z"/>',
  share: '<path d="M12 15V4M8 7.500 12 3.500l4 4M6 11H5v9h14v-9h-1"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  back: '<path d="M20 12H5M11 5l-7 7 7 7"/>',
  expand: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
  soundOn: '<path d="M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 0 1 0 7"/>',
  soundOff: '<path d="M4 9v6h4l5 4V5L8 9zM16 9.500l5 5M21 9.500l-5 5"/>',
  send: '<path d="M12 19V5M6 11l6-6 6 6"/>'
};
export const icon = name => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
