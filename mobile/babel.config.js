module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Lets `import m0000 from './0000_x.sql'` inline Drizzle migration files as strings.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
