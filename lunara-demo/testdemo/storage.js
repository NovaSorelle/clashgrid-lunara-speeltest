const native=window.localStorage;
const prefix='clashgrid:public-lunara-demo:';
window.lunaraDemoStorage=Object.freeze({
  getItem(key){return native.getItem(prefix+key);},
  setItem(key,value){return native.setItem(prefix+key,value);},
  removeItem(key){return native.removeItem(prefix+key);},
});
