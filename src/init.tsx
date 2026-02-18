import { registry } from "@jahia/ui-extender";
import { UnomiPropertySelector } from "./selector/UnomiPropertySelector";

export default function () {
  registry.add("callback", "unomiProfileCardSelector", {
    targets: ["jahiaApp-init:20"],
    showOnNodeTypes: ["profilnt:profileCard"],
    callback: () => {
      registry.add("selectorType", "UnomiPropertySelector", {
        cmp: UnomiPropertySelector,
        supportMultiple: true,
      });
      console.log("%c UnomiPropertySelector is activated", "color: #3c8cba");
    },
  });
}
