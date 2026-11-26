import cloneDeep from 'lodash.clonedeep';
import Parser from './parser';
import Preset from './preset';

const createDevice = () =>
  Parser.parseDevice([new Uint8Array(1015), new Uint8Array(911)]);

describe('Preset', () => {
  it('round-trips an export without changes', () => {
    const device = createDevice();
    const preset = JSON.parse(JSON.stringify(Preset.create(device, 'Test')));

    expect(() => Preset.validate(preset)).not.toThrow();
    expect(Preset.diff(device, preset)).toEqual([]);
  });

  it('returns only the changed parameters, setup first', () => {
    const device = createDevice();
    const preset = Preset.create(cloneDeep(device), 'Test');
    preset.device.outputs['2'].eqs[3].eQGain = 3;
    preset.device.setup.stereolink = true;

    const changes = Preset.diff(device, preset);

    expect(changes.map(({label}) => label)).toEqual([
      'Setup · Stereolink',
      'Output 2 · EQ 3 · EQ Gain'
    ]);
    expect(changes[1].command).toEqual({
      param: 'eQGain',
      group: 'outputs',
      channelId: '2',
      eq: 3,
      value: 3
    });
    expect(() =>
      Parser.serializeCommands(
        0,
        cloneDeep(device),
        changes.map(({command}) => command)
      )
    ).not.toThrow();
  });

  it('rejects files with invalid values', () => {
    const preset = Preset.create(createDevice(), 'Test');
    preset.device.outputs['1'].eqs[1].eQGain = 1000;

    expect(() => Preset.validate(preset)).toThrow(/Output 1 · EQ 1 · EQ Gain/);
    expect(() => Preset.validate({foo: 1})).toThrow(/Not a DCX preset/);
  });
});
