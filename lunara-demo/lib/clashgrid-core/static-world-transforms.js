import * as T from 'three';

// Static furniture and GPU-animated flowerbeds have immutable local transforms.
// Repropagate only if their parent actually moves (including a reattachment).
export function staticWorldTransforms(root,dynamic=new Set()){
  const paths=new Set();
  for(const item of dynamic){for(let p=item;p&&p!==root.parent;p=p.parent)paths.add(p);}
  root.updateWorldMatrix(true,true);
  function seal(node){
    if(paths.has(node)){for(const child of node.children)seal(child);return;}
    const inherited=new T.Matrix4();if(node.parent)inherited.copy(node.parent.matrixWorld);
    const propagate=node.updateMatrixWorld;
    node.updateMatrixWorld=function(force){
      if(this.parent&&inherited.equals(this.parent.matrixWorld))return;
      if(this.parent)inherited.copy(this.parent.matrixWorld);
      propagate.call(this,true);
    };
  }
  seal(root);
}
