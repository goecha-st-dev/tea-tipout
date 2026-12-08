export const syntheticNames = {
  server: ['QA Server A', 'QA Server B'],
  busser: ['QA Busser'],
  host: ['QA Host'],
  runner: ['QA Runner'],
  bartender: ['QA Bartender'],
};
export const syntheticDirectory = Object.entries(syntheticNames).flatMap(([role, names]) => names.map(name => ({ role, name })));
