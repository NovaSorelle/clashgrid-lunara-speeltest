// Releasefragment uit groepen.js. Dit previewadres heeft een eigen browseropslag.
import {alphaOwner} from '/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/alpha-context.js';

const playerStoragePrefix=alphaOwner()?'alpha01-owner/':
  new URLSearchParams(location.search).get('profiel')==='ontwikkelaar'?'v9-test/':'';
export const playerStore={
  getItem(key){return (playerStoragePrefix?sessionStorage:window.lunaraDemoStorage).getItem(playerStoragePrefix+key);},
  setItem(key,value){(playerStoragePrefix?sessionStorage:window.lunaraDemoStorage).setItem(playerStoragePrefix+key,value);}
};

export function withRewardLock(write){
  if(navigator.locks)return navigator.locks.request('clashgrid-lunara-demo-reward',write);
  // A readwrite transaction serializes synchronous ledger writes across tabs on this origin.
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('clashgrid-lunara-demo-ledger-lock',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('turn');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result,txn=db.transaction('turn','readwrite');
      let result,failure;
      txn.objectStore('turn').get('reward').onsuccess=()=>{
        try{result=write();}catch(error){failure=error;txn.abort();}
      };
      txn.oncomplete=()=>{db.close();resolve(result);};
      txn.onabort=()=>{db.close();reject(failure||txn.error);};
    };
  });
}
