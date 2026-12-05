import {paintImageFacade} from '../facade.js?v=roof-facade-color-20261206';
export function paintManekinekoFacade(quad,mesh,polygon,options={}){
 return paintImageFacade(quad,mesh,polygon,{...options,texture:'manekineko',backgroundColor:0xffffff,logoAspectRatio:600/260});
}
