import React from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Container, Nav, Navbar } from 'react-bootstrap';
import logo from '../resources/logo.svg';
import NAV_LINKS from './navLinks';

function TitleBar({ hide = false }) {
  if (hide) {
    return;
  }
  return (
    <Navbar expand="md" bg="dark" data-bs-theme="dark" className="px-md-2 mb-3 border-bottom shadow-sm" collapseOnSelect>
      <Container fluid>
        <Navbar.Brand as={Link} to="/" className="h3 mb-0"><img src={logo} width="30" height="30" className="d-inline-block align-top me-2" alt="Bus" /> WeGo Transit Map</Navbar.Brand>
        <Navbar.Toggle aria-controls="title-bar-nav" />
        <Navbar.Collapse id="title-bar-nav">
          <Nav className="ms-auto">
            {NAV_LINKS.map(({ to, label, icon }) => (
              <Nav.Link key={to} as={Link} to={to} eventKey={to} className="text-light text-nowrap"><FontAwesomeIcon icon={icon} fixedWidth={true} /> {label}</Nav.Link>
            ))}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}

TitleBar.propTypes = {
  hide: PropTypes.bool,
};

export default TitleBar;
