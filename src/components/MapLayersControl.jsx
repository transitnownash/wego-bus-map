import React from 'react';
import PropTypes from 'prop-types';
import { Dropdown, Form } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLayerGroup } from '@fortawesome/free-solid-svg-icons';

function MapLayersControl({ options, visible, onChange }) {
  return (
    <Dropdown className="map-layers-control" align="end" autoClose="outside">
      <Dropdown.Toggle variant="light" className="map-control-button" aria-label="Map layers">
        <FontAwesomeIcon icon={faLayerGroup} fixedWidth={true} size="lg" />
      </Dropdown.Toggle>
      <Dropdown.Menu className="px-3 py-2">
        {options.map(({ key, label }) => (
          <Form.Check
            key={key}
            id={`map-layer-${key}`}
            type="checkbox"
            label={label}
            checked={visible[key]}
            onChange={(e) => onChange((v) => ({ ...v, [key]: e.target.checked }))}
          />
        ))}
      </Dropdown.Menu>
    </Dropdown>
  );
}

MapLayersControl.propTypes = {
  options: PropTypes.array.isRequired,
  visible: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
};

export default MapLayersControl;
