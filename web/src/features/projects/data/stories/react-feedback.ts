import * as m from "@workspace/i18n/messages"
import type { ProjectStorySection } from "../project-stories"

export function getFeedbackStory(): ProjectStorySection[] {
  return [
    {
      id: "annotation",
      title: m.feedback_story_annotation_title(),
      paragraphs: [m.feedback_story_annotation_body()],
      images: [
        {
          src: "assets/react-feedback/form.webp",
          alt: m.feedback_story_form_alt(),
          caption: m.feedback_story_form_caption(),
          width: 1280,
          height: 613,
        },
        {
          src: "assets/react-feedback/report.webp",
          alt: m.feedback_story_report_alt(),
          caption: m.feedback_story_report_caption(),
          width: 1280,
          height: 613,
        },
      ],
    },
    {
      id: "integration",
      title: m.feedback_story_integration_title(),
      paragraphs: [
        m.feedback_story_integration_p1(),
        m.feedback_story_integration_p2(),
      ],
      images: [],
    },
  ]
}
