import React from 'react';
import PropTypes from 'prop-types';
import { OverlayTrigger, Tooltip } from 'react-bootstrap';

function HelpTip({ tip, children }) {
  return (
    <OverlayTrigger placement="top" trigger={['hover', 'focus']} overlay={<Tooltip>{tip}</Tooltip>}>
      <span className="help-tip" tabIndex={0}>{children}</span>
    </OverlayTrigger>
  );
}

HelpTip.propTypes = {
  tip: PropTypes.node.isRequired,
  children: PropTypes.node.isRequired,
};

export default HelpTip;
