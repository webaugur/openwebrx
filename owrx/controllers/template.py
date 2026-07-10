from owrx.controllers import Controller
from owrx.details import ReceiverDetails
from owrx.config import Config
from string import Template
from importlib.resources import files as package_files


class TemplateController(Controller):
    def render_template(self, file, **vars):
        file_content = package_files("htdocs").joinpath(file).read_text(encoding="utf-8")
        template = Template(file_content)

        return template.safe_substitute(**vars)

    def serve_template(self, file, **vars):
        self.send_response(self.render_template(file, **vars), content_type="text/html")

    def default_variables(self):
        return {}


class WebpageController(TemplateController):
    def get_document_root(self):
        path_parts = [part for part in self.request.path[1:].split("/")]
        levels = max(0, len(path_parts) - 1)
        return "../" * levels

    def header_variables(self):
        # map_type query suffix for the toolbar Map link (empty on non-map pages)
        variables = {"document_root": self.get_document_root(), "map_type": ""}
        variables.update(ReceiverDetails().__dict__())
        return variables

    def template_variables(self):
        header = self.render_template("include/header.include.html", **self.header_variables())
        return {"header": header, "document_root": self.get_document_root()}


class IndexController(WebpageController):
    def indexAction(self):
        self.serve_template("index.html", **self.template_variables())


class MapController(WebpageController):
    def indexAction(self):
        self.serve_template("map-{}.html".format(self.map_type()), **self.template_variables())

    def header_variables(self):
        # Invert map type for the "map" toolbar icon so users can switch engines
        variables = super().header_variables()
        map_type = self.map_type()
        if map_type == "google":
            variables.update({"map_type": "?type=leaflet"})
        elif map_type == "leaflet":
            variables.update({"map_type": "?type=google"})
        return variables

    def map_type(self):
        pm = Config.get()
        if "type" not in self.request.query:
            map_type = pm["map_type"]
        else:
            map_type = self.request.query["type"][0]
            if map_type not in ["google", "leaflet"]:
                map_type = pm["map_type"]
        # Google Maps needs an API key; fall back to free Leaflet if missing
        if map_type == "google" and not pm["google_maps_api_key"]:
            map_type = "leaflet"
        return map_type
