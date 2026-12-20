export const DEFAULT_SELF_NODE_NAME = 'NODEXXX';

let selfNodeName = DEFAULT_SELF_NODE_NAME;

export function getSelfNodeName() {
  return selfNodeName;
}

export function saveSelfNodeName(name: string) {
  selfNodeName = name;
}
