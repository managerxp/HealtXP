import Select from "react-select";

function MultiSelect({ name, options, onChange, ...props }) {
  return (
    <Select
      border="1px solid hsl(0, 0%, 80%)"
      closeMenuOnSelect={false}
      isMulti
      name={name}
      options={options}
      className="basic-multi-select"
      classNamePrefix="select"
      onChange={onChange}
      {...props}
    />
  );
}

export default MultiSelect;
