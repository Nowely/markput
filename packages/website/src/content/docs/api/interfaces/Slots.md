---
editUrl: false
next: false
prev: false
title: "Slots"
---

Defined in: [react/markput/src/types.ts:133](https://github.com/Nowely/marked-input/blob/next/packages/react/markput/src/types.ts#L133)

Available slots for customizing MarkedInput internal components

## Extends

- `CoreSlots`

## Properties

### container?

```ts
container?: ElementType<Record<string, unknown>>;
```

Defined in: [react/markput/src/types.ts:135](https://github.com/Nowely/marked-input/blob/next/packages/react/markput/src/types.ts#L135)

Root container component

#### Overrides

`CoreSlots.container`

***

### paragraph?

```ts
paragraph?: string | ComponentClass<any, any> | FunctionComponent<any>;
```

Defined in: [core/src/shared/types.ts:262](https://github.com/Nowely/marked-input/blob/next/packages/core/src/shared/types.ts#L262)

The component a row with NO kind renders through. A kind brings its own, so this is never asked for one.

#### Inherited from

`CoreSlots.paragraph`
