/** First integration step: horizontal positioning without changing pagination or moving editable nodes. */
export const mediaPlacements=[["start","بداية السطر"],["center","الوسط"],["end","نهاية السطر"]] as const;
export type MediaPlacement=typeof mediaPlacements[number][0];
export function readMediaPlacement(value:unknown):MediaPlacement|null {
 return mediaPlacements.find(([id])=>id===value)?.[0]??null;
}
export const mediaPlacementAttribute={
 default:null,
 parseHTML:(el:HTMLElement)=>readMediaPlacement(el.dataset.mediaPlacement),
 renderHTML:(attrs:Record<string,unknown>)=>{const value=readMediaPlacement(attrs.mediaPlacement);return value?{"data-media-placement":value}:{};}
};
export function applyMediaPlacement(dom:HTMLElement,attrs:Record<string,unknown>){
 const placement=readMediaPlacement(attrs.mediaPlacement);
 if(placement)dom.dataset.mediaPlacement=placement;else delete dom.dataset.mediaPlacement;
}
