export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        asphalt: '#20242A',
        bitumen: '#2E343C',
        marking: '#F2C230',
        concrete: '#E4E6E8',
        paper: '#F4F6F7',
        signal: '#1D5FA8',
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'Impact', 'sans-serif'],
        body: ['"Source Sans 3"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
