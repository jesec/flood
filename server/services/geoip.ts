import {isIP} from 'node:net';

import {Reader} from '@maxmind/geoip2-node';

import * as data from '../geoip/data';

const r = Reader.openBuffer(data.data);

function extractIPAddress(address: string): string {
  if (address.startsWith('[')) {
    const end = address.indexOf(']');
    return end === -1 ? address : address.slice(1, end);
  }

  if (isIP(address) !== 0) {
    return address;
  }

  const separator = address.lastIndexOf(':');
  if (separator !== -1 && isIP(address.slice(0, separator)) === 4) {
    return address.slice(0, separator);
  }

  return address;
}

export function lookup(address: string): string {
  try {
    return r.country(extractIPAddress(address))?.country?.isoCode ?? '';
  } catch {
    return '';
  }
}
