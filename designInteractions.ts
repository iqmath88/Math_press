export type DesignHistory<T>={past:T[];present:T;future:T[];group:string|null;at:number};
export type DesignAction<T>={type:"set";update:T|((v:T)=>T);group:string|null;at:number}|{type:"undo"|"redo"}|{type:"reset";value:T};
export function initialDesignHistory<T>(present:T):DesignHistory<T>{return {past:[],present,future:[],group:null,at:0};}
export function designHistory<T>(state:DesignHistory<T>,action:DesignAction<T>):DesignHistory<T>{
 if(action.type==="reset")return initialDesignHistory(action.value);
 if(action.type==="undo"){if(!state.past.length)return state;return {past:state.past.slice(0,-1),present:state.past[state.past.length-1],future:[state.present,...state.future],group:null,at:0};}
 if(action.type==="redo"){if(!state.future.length)return state;return {past:[...state.past,state.present].slice(-25),present:state.future[0],future:state.future.slice(1),group:null,at:0};}
 if(action.type!=="set")return state;
 const next=typeof action.update==="function"?(action.update as (v:T)=>T)(state.present):action.update;
 if(next===state.present)return state;
 const merge=action.group!==null&&action.group===state.group&&action.at-state.at<1200;
 return {past:merge?state.past:[...state.past,state.present].slice(-25),present:next,future:[],group:action.group,at:action.at};
}

export function designPointerDelta(clientX: number, clientY: number, origin: { x: number; y: number }, scaleX: number, scaleY = scaleX) {
  return { dx: (clientX - origin.x) * scaleX, dy: (clientY - origin.y) * scaleY };
}

export function reorderDesignLayer<T>(layers: readonly T[], index: number, target: number): T[] | null {
  if (index < 0 || target < 0 || index >= layers.length || target >= layers.length || index === target) return null;
  const copy = [...layers];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}
