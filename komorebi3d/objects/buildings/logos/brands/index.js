// Logo registry: brand identity is independent of any OSM amenity/shop category.
// Existing facade painters and brand definitions remain stable during migration.
import {kaikatsu} from '../../leisure/kaikatsu.js?v=kaikatsu-name-v1-20261122';
import {bamiyan} from '../../food/bamiyan.js?v=food-bamiyan-v1-20261122';
import {isomaru} from '../../food/isomaru.js?v=isomaru-wide-v1-20261122';
import {torikizoku} from '../../food/torikizoku.js?v=food-torikizoku-v1-20261122';
import {hoshino} from './hoshino.js?v=hoshino-coffee-logo-v1-20261123';
import {rakutenMobile} from './rakuten-mobile.js?v=rakuten-mobile-v1-20261123';
import {hidakaya} from '../../food/hidakaya.js?v=food-image-logo-v1-20261123';
import {tonkatsuTonichi} from './tonkatsu-tonichi.js?v=tonkatsu-tonichi-v1-20261123';
import {paintKaikatsuFacade} from '../../leisure/kaikatsu-sign.js?v=shared-facade-priority-v1-20261128';
import {paintBamiyanFacade} from '../../food/bamiyan-sign.js?v=shared-facade-priority-v1-20261128';
import {paintIsomaruFacade} from '../../food/isomaru-sign.js?v=shared-facade-priority-v1-20261128';
import {paintTorikizokuFacade} from '../../food/torikizoku-sign.js?v=shared-facade-priority-v1-20261128';
import {paintHoshinoFacade} from './hoshino-sign.js?v=shared-facade-priority-v1-20261128';
import {paintRakutenMobileFacade} from './rakuten-mobile-sign.js?v=shared-facade-priority-v1-20261128';
import {paintHidakayaFacade} from '../../food/hidakaya-sign.js?v=shared-facade-priority-v1-20261128';
import {paintTonkatsuTonichiFacade} from './tonkatsu-tonichi-sign.js?v=shared-facade-priority-v1-20261128';
import {welcia} from './welcia.js?v=welcia-png-v1-20261124';
import {paintWelciaFacade} from './welcia-sign.js?v=shared-facade-priority-v1-20261128';
import {doutor} from './doutor.js?v=doutor-daikokuya-v1-20261124';
import {paintDoutorFacade} from './doutor-sign.js?v=shared-facade-priority-v1-20261128';
import {daikokuya} from './daikokuya.js?v=doutor-daikokuya-v1-20261124';
import {paintDaikokuyaFacade} from './daikokuya-sign.js?v=shared-facade-priority-v1-20261128';
import {mosBurger} from './mos-burger.js?v=mos-burger-v1-20261125';
import {paintMosBurgerFacade} from './mos-burger-sign.js?v=shared-facade-priority-v1-20261128';
import {manekineko} from './manekineko.js?v=manekineko-v1-20261126';
import {paintManekinekoFacade} from './manekineko-sign.js?v=shared-facade-priority-v1-20261128';
import {matsumotoKiyoshi} from './matsumoto-kiyoshi.js?v=matsumoto-kiyoshi-v1-20261127';
import {paintMatsumotoKiyoshiFacade} from './matsumoto-kiyoshi-sign.js?v=shared-facade-priority-v1-20261128';
export const LOGO_BRANDS=Object.freeze([
 {brand:kaikatsu,paint:paintKaikatsuFacade},
 {brand:bamiyan,paint:paintBamiyanFacade},
 {brand:isomaru,paint:paintIsomaruFacade},
 {brand:torikizoku,paint:paintTorikizokuFacade},
 {brand:hoshino,paint:paintHoshinoFacade},
 {brand:rakutenMobile,paint:paintRakutenMobileFacade},
 {brand:hidakaya,paint:paintHidakayaFacade},
 {brand:tonkatsuTonichi,paint:paintTonkatsuTonichiFacade},
 {brand:doutor,paint:paintDoutorFacade},
 {brand:daikokuya,paint:paintDaikokuyaFacade},
 {brand:welcia,paint:paintWelciaFacade},
 {brand:mosBurger,paint:paintMosBurgerFacade},
 {brand:manekineko,paint:paintManekinekoFacade},
 {brand:matsumotoKiyoshi,paint:paintMatsumotoKiyoshiFacade}
]);
