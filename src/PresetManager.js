import React, {PureComponent} from 'react';
import Button from 'react-bootstrap/Button';
import Table from 'react-bootstrap/Table';
import PropTypes from 'prop-types';
import Preset from './dcx2496/preset';

class PresetManager extends PureComponent {
  static defaultProps = {
    device: null,
    deviceName: ''
  };

  static propTypes = {
    device: PropTypes.object,
    deviceName: PropTypes.string,
    onImport: PropTypes.func.isRequired
  };

  state = {};

  handleExport = () => {
    const {device, deviceName} = this.props;
    const preset = Preset.create(device, deviceName);
    const blob = new Blob([JSON.stringify(preset, null, 2)], {
      type: 'application/json'
    });
    const date = preset.exportedAt.slice(0, 10);
    const name = (deviceName || 'device').replace(/[^\w-]+/g, '_');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `dcx-${name}-${date}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  handleFile = async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) {
      return;
    }

    try {
      const preset = JSON.parse(await file.text());
      Preset.validate(preset);
      const changes = Preset.diff(this.props.device, preset);
      this.setState({
        fileName: file.name,
        preset,
        changes,
        error: null,
        status: null
      });
    } catch (error) {
      this.setState({error: error.message, changes: null, status: null});
    }
  };

  handleApply = async () => {
    const {changes, preset} = this.state;
    this.setState({status: 'applying', error: null});

    try {
      const device = await this.props.onImport(
        changes.map(({command}) => command)
      );
      const remaining = Preset.diff(device, preset);
      if (remaining.length === 0) {
        this.setState({status: 'done', changes: null});
      } else {
        this.setState({status: 'failed', changes: remaining});
      }
    } catch (error) {
      this.setState({status: null, error: error.message});
    }
  };

  render() {
    const {device} = this.props;
    const {fileName, changes, error, status} = this.state;

    if (!device || !device.isReady) {
      return <p>No device connected.</p>;
    }

    return (
      <div>
        <p>Save the current device settings to a file.</p>
        <Button onClick={this.handleExport}>Export</Button>
        <hr />
        <p>
          Load a file to compare it with the device. Only the differing
          parameters are sent.
        </p>
        <input
          type="file"
          accept=".json,application/json"
          disabled={status === 'applying'}
          onChange={this.handleFile}
        />
        {error && <p className="text-danger mt-3">{error}</p>}
        {status === 'done' && (
          <p className="text-success mt-3">
            Import successful: the device matches {fileName}.
          </p>
        )}
        {status === 'failed' && (
          <p className="text-danger mt-3">
            Import failed: the device did not take over all values.
          </p>
        )}
        {changes && changes.length === 0 && (
          <p className="mt-3">{fileName} matches the device settings.</p>
        )}
        {changes && changes.length > 0 && (
          <div className="mt-3">
            <p>
              {fileName}: {changes.length} parameter
              {changes.length === 1 ? '' : 's'} differ.
            </p>
            <div style={{maxHeight: '40vh', overflowY: 'auto'}}>
              <Table size="sm" striped>
                <thead>
                  <tr>
                    <th>Parameter</th>
                    <th>Device</th>
                    <th>File</th>
                  </tr>
                </thead>
                <tbody>
                  {changes.map(({label, from, to}) => (
                    <tr key={label}>
                      <td>{label}</td>
                      <td>{from}</td>
                      <td>{to}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <Button
              variant="success"
              disabled={status === 'applying'}
              onClick={this.handleApply}
            >
              {status === 'applying' ? 'Applying…' : 'Apply'}
            </Button>
          </div>
        )}
      </div>
    );
  }
}

export default PresetManager;
