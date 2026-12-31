import { faRoute, faInfoCircle, faBicycle, faGauge } from '@fortawesome/free-solid-svg-icons';

const NAV_LINKS = [
  { to: '/about', label: 'About', icon: faInfoCircle },
  { to: '/routes', label: 'Routes', icon: faRoute },
  { to: '/bcycle', label: 'BCycle', icon: faBicycle },
  { to: '/performance', label: 'Performance', icon: faGauge },
];

export default NAV_LINKS;
