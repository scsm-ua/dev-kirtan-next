/* eslint-disable @next/next/no-img-element */
import './Loader.scss';
import { PATH } from '@/other/constants';

/**
 *
 */
function Loader() {
  return (
    <div className="Loader">
      <div className="Loader__container">
        <img
          alt=""
          className="Loader__image"
          height={27}
          src={PATH.IMG.LOGO}
          width={99}
        />
      </div>
    </div>
  );
}

/**/
export default Loader;
