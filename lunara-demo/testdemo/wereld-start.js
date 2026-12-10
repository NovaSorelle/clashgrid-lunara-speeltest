if(window.top===window){
  location.replace('/clashgrid-lunara-speeltest/lunara-demo/');
}else{
const signal = phase => parent.postMessage({type: 'lunara-testdemo', phase}, location.origin);
function shareSafeArea() {
  const documentStyle = document.documentElement.style;
  for (const edge of ['top', 'bottom']) {
    const raw = parent.getComputedStyle(parent.document.documentElement).getPropertyValue('--demo-safe-' + edge);
    if (raw.trim()) documentStyle.setProperty('--route-safe-' + edge, raw.trim());
  }
}
shareSafeArea();
window.addEventListener('resize', shareSafeArea);
signal(0);
import('/clashgrid-lunara-speeltest/lunara-demo/lunara/v1/demo.js').catch(error => {
  console.error(error);
  signal('error');
});

}
