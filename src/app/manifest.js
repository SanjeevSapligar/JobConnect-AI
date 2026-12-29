export default function manifest() {
  return {
    id: '/',
    name: 'JobConnect AI',
    short_name: 'JobConnect',
    // JC brand mark is shared with the installed app icon.
    description: 'Find BPO and call-centre jobs, manage recruitment and connect with hiring teams across India.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#071522',
    theme_color: '#071522',
    orientation: 'portrait-primary',
    categories: ['business', 'productivity'],
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
    ]
  };
}
