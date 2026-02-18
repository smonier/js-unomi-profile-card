import {
  AddResources,
  Island,
  buildModuleFileUrl,
  jahiaComponent,
} from "@jahia/javascript-modules-library";
import type { UnomiProfileCardProps, UnomiProfileCardClientProps } from "./types";
import UnomiProfileCardIsland from "./interactive.island.client";

export default jahiaComponent(
  {
    componentType: "view",
    nodeType: "profilnt:profileCard",
    name: "default",
    displayName: "Profile Card - display info in Card - vertical layout",
  },
  (props: UnomiProfileCardProps, { renderContext }) => {
    const site = renderContext.getSite();
    const siteKey = site ? site.getSiteKey() : undefined;
    const localeObj = renderContext.getMainResourceLocale();
    const locale = localeObj ? localeObj.getLanguage() : "en";
    const workspace = renderContext.getWorkspace();
    const isEdit = renderContext.isEditMode();
    const unomiProperties = Array.isArray(props.unomiProperties)
      ? props.unomiProperties
      : props.unomiProperties
        ? [props.unomiProperties]
        : [];

    const nodeUuid = (() => {
      const fromProps =
        (props as { "jcr:uuid"?: string })?.["jcr:uuid"] ||
        (props as { uuid?: string })?.uuid;
      if (fromProps) {
        return fromProps;
      }
      try {
        const mainResource = renderContext?.getMainResource?.();
        const node = mainResource?.getNode?.();
        if (node && typeof node.getIdentifier === "function") {
          return node.getIdentifier();
        }
      } catch {
        return undefined;
      }
      return undefined;
    })();
    const clientProps: UnomiProfileCardClientProps = {
      unomiProperties,
      layout: "card",
      formatedProperties: props.formatedProperties,
      context: {
        siteKey,
        locale,
        workspace: workspace || "LIVE",
        isEdit,
        nodeUuid,
      },
    };

    return (
      <>
        <AddResources type="css" resources={buildModuleFileUrl("dist/assets/style.css")} />
        <Island component={UnomiProfileCardIsland} props={clientProps} />
      </>
    );
  },
);
