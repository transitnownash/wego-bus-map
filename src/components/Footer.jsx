import React from 'react';
import { faGithub } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Link } from 'react-router-dom';
import NAV_LINKS from './navLinks';

function Footer() {
  return (
    <div className="my-4">
      <ul className="nav justify-content-center">
        <li className="nav-item">
          <Link className="nav-link" to='/'>Map</Link>
        </li>
        <li className="vr"></li>
        {NAV_LINKS.map(({ to, label }) => (
          <li key={to} className="nav-item">
            <Link className="nav-link" to={to}>{label}</Link>
          </li>
        ))}
        <li className="vr"></li>
        <li className="nav-item">
          <a className="nav-link" target="_blank" href="https://github.com/transitnownash/wego-bus-map" rel="noreferrer"><FontAwesomeIcon icon={faGithub} fixedWidth={true}></FontAwesomeIcon></a>
        </li>
      </ul>
    </div>
  );
}

export default Footer;
