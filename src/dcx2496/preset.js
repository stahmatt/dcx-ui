import Parser from './parser';

const constants = require('./constants');

const FORMAT = 1;
const {commands} = Parser;

// Every parameter of the device, in the order the import sends them:
// setup first (output config, stereolink, ...), then each channel.
const slots = (() => {
  const list = [];
  const add = (definition, path, command, label) => {
    const parameter = Parser.camelize(definition.name);
    list.push({
      definition,
      path: [...path, parameter],
      command: {...command, param: parameter},
      label: `${label} · ${definition.name}`
    });
  };

  commands.setupCommands.forEach((definition) => {
    add(definition, ['setup'], {}, 'Setup');
  });

  constants.CHANNELS.forEach((channelId, index) => {
    const group = index < 4 ? 'inputs' : 'outputs';
    const title = `${group === 'inputs' ? 'Input' : 'Output'} ${channelId}`;

    commands.inputOutputCommands.forEach((definition) => {
      add(definition, [group, channelId], {group, channelId}, title);
    });

    if (group === 'outputs') {
      commands.outputCommands.forEach((definition) => {
        add(definition, [group, channelId], {channelId}, title);
      });
    }

    for (let eq = 1; eq <= 9; eq++) {
      commands.eqCommands.forEach((definition) => {
        add(
          definition,
          [group, channelId, 'eqs', eq],
          {group, channelId, eq},
          `${title} · EQ ${eq}`
        );
      });
    }
  });

  return list;
})();

const get = (object, path) =>
  path.reduce((value, key) => (value == null ? undefined : value[key]), object);

const isValid = ({type, values, min, max, step}, value) => {
  if (type === 'bool') {
    return typeof value === 'boolean';
  }

  if (type === 'enum') {
    return values.includes(value);
  }

  if (typeof value !== 'number' || value < min || value > max) {
    return false;
  }

  const steps = (value - min) / step;
  return Math.abs(steps - Math.round(steps)) < 1e-6;
};

const formatValue = ({type, unit}, value) => {
  if (type === 'bool') {
    return value ? 'On' : 'Off';
  }

  return unit ? `${value} ${unit}` : String(value);
};

const Preset = {
  create({setup, inputs, outputs}, deviceName) {
    return {
      format: FORMAT,
      deviceName,
      exportedAt: new Date().toISOString(),
      device: {setup, inputs, outputs}
    };
  },

  // Throws with a readable message if the file is not a usable preset.
  validate(preset) {
    if (!preset || preset.format !== FORMAT || !preset.device) {
      throw new Error('Not a DCX preset file.');
    }

    slots.forEach(({definition, path, label}) => {
      const value = get(preset.device, path);
      if (!isValid(definition, value)) {
        throw new Error(`Invalid value for ${label}: ${JSON.stringify(value)}`);
      }
    });
  },

  // Changes needed to turn the current device state into the preset.
  diff(current, preset) {
    return slots
      .filter(({definition, path}) => {
        const from = get(current, path);
        const to = get(preset.device, path);
        return (
          Parser.getCommandData(definition, from) !==
          Parser.getCommandData(definition, to)
        );
      })
      .map(({definition, path, command, label}) => ({
        command: {...command, value: get(preset.device, path)},
        label,
        from: formatValue(definition, get(current, path)),
        to: formatValue(definition, get(preset.device, path))
      }));
  }
};

export default Preset;
