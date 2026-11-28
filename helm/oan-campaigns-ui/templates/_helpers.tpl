{{- define "ui.name" -}}{{ .Release.Name }}-ui{{- end -}}
{{- define "ui.labels" -}}
app.kubernetes.io/name: oan-campaigns-ui
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Values.image.tag | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end -}}
{{- define "ui.selector" -}}
app.kubernetes.io/name: oan-campaigns-ui
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end -}}
