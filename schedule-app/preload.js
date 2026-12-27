const { contextBridge, ipcRenderer } = require('electron');

const call = (channel) => (arg) => ipcRenderer.invoke(channel, arg);
contextBridge.exposeInMainWorld('api', {
  load: call('load'),
  save: call('save'),
  exportJson: call('export'),
  importJson: call('import'),
  openFolder: call('open-folder'),
  print: call('print'),
  pdf: call('pdf')
});
