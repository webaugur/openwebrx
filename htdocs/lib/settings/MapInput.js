$.fn.mapInput = function() {
    this.each(function() {
        var $el = $(this);
        var field_id = $el.attr("for");
        var $lat = $('#' + field_id + '-lat');
        var $lon = $('#' + field_id + '-lon');
        var mapEngine = ($el.data('map-type') || 'leaflet').toString();
        var googleKey = ($el.data('key') || '').toString();
        var tileUrl = ($el.data('tile-url') || '').toString();
        var tileAttr = ($el.data('tile-attribution') || '© OpenStreetMap contributors').toString();
        var lat = parseFloat($lat.val());
        var lon = parseFloat($lon.val());
        if (isNaN(lat)) lat = 0;
        if (isNaN(lon)) lon = 0;

        // Prefer Google only when explicitly selected and a key is present
        if (mapEngine === 'google' && googleKey) {
            $.getScript('https://maps.googleapis.com/maps/api/js?key=' + googleKey).done(function(){
                $el.css('height', '200px');
                var lp = new locationPicker($el.get(0), {
                    lat: lat,
                    lng: lon
                }, {
                    zoom: 7
                });

                google.maps.event.addListener(lp.map, 'idle', function(){
                    var pos = lp.getMarkerPosition();
                    $lat.val(pos.lat);
                    $lon.val(pos.lng);
                });
            });
            return;
        }

        // Free/local default: Leaflet + OSM (or custom tile URL)
        var leafletBase = '../static/lib/leaflet/';
        // Settings pages live under /settings/... so document_root-relative static path varies;
        // try absolute-from-root first.
        if (window.location.pathname.indexOf('/settings') === 0 || $el.data('static-root')) {
            leafletBase = ($el.data('static-root') || '/static/') + 'lib/leaflet/';
        }

        function loadCss(href) {
            var $dfd = $.Deferred();
            if ($('link[href="' + href + '"]').length) {
                $dfd.resolve();
                return $dfd.promise();
            }
            $('<link rel="stylesheet" type="text/css" />')
                .attr('href', href)
                .on('load error', function() { $dfd.resolve(); })
                .appendTo('head');
            return $dfd.promise();
        }

        loadCss(leafletBase + 'leaflet.css').then(function() {
            var loadLeaflet = (typeof L !== 'undefined')
                ? $.Deferred().resolve().promise()
                : $.getScript(leafletBase + 'leaflet.js');

            loadLeaflet.done(function() {
                if (L.Icon && L.Icon.Default) {
                    L.Icon.Default.imagePath = leafletBase + 'images/';
                }

                $el.css({ height: '200px', width: '100%' });
                var map = L.map($el.get(0), {
                    center: [lat, lon],
                    zoom: 7
                });

                var url = tileUrl || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
                L.tileLayer(url, {
                    maxZoom: 19,
                    attribution: tileAttr
                }).addTo(map);

                var marker = L.marker([lat, lon], { draggable: true }).addTo(map);

                function syncInputs(ll) {
                    $lat.val(ll.lat.toFixed(6));
                    $lon.val(ll.lng.toFixed(6));
                }

                marker.on('dragend', function() {
                    syncInputs(marker.getLatLng());
                });

                map.on('click', function(e) {
                    marker.setLatLng(e.latlng);
                    syncInputs(e.latlng);
                });

                // Keep map sized after layout settles
                setTimeout(function() { map.invalidateSize(); }, 100);
            });
        });
    });
};
