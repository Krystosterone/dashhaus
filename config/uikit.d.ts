declare module "uikit/src/js/core/drop.js" {
  const Drop: object;
  export default Drop;
}

declare module "uikit/src/js/api/index.js" {
  const UIkit: {
    component(name: "dropdown", component: object): void;
    dropdown(element: HTMLElement, options: {
      mode: "click";
      toggle: false;
      animation: false;
      offset: number;
      pos: "bottom-right";
    }): {
      show(target: HTMLElement, delay: boolean): void;
      $destroy(): void;
    };
  };
  export default UIkit;
}
